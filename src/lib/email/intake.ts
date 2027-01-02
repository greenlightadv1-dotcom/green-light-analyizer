import "server-only";

import { evaluateOffer } from "@/lib/ai/evaluate";
import type { EvaluationResult } from "@/lib/ai/types";
import { screenInboundEmail } from "@/lib/ai/spam-filter";
import { classifyInboundEmail } from "@/lib/ai/email-classify";
import { domainOf, judgeSponsor } from "@/lib/ai/sponsor-verdict";
import {
  confirmationLinkPathFromText,
  confirmationRequesterFromText,
  encodeConfirmationDetail,
  isGmailForwardingConfirmation,
} from "./gmail-confirmation";
import { ACCOUNT_MAIL_DETAIL, CLASSIFIER_UNAVAILABLE_DETAIL, EMPTY_BODY_DETAIL } from "./held";
import { ACCEPTED_INBOUND_DOMAINS } from "@/lib/alias";
import { maskSensitiveData } from "@/lib/mask";
import { runSecurityCheck } from "@/lib/security/check";
import { createAdminClient } from "@/lib/supabase/admin";
import { escapeLikePattern } from "@/lib/supabase/like";
import { notifyNewDeal } from "@/lib/whatsapp";
import { pushForwardingConfirmation, pushNewDeal, pushNewMessage } from "@/lib/push/notify";
import { log } from "@/lib/log";
import type { CountryShare, SponsorshipType } from "@/lib/types/database";
import { isVerifiedGeoFresh } from "@/lib/oauth/youtube-freshness";
import { kitPricingFields } from "@/lib/deals/rate-card";
import {
  buildOfferText,
  findInboundAlias,
  mergeReceivedEmail,
  summarizeAttachments,
  type NormalizedEmail,
} from "./parse";
import { threadAnchorFromHeaders } from "./threading";
import { fetchReceivedEmail } from "./received";
import { buildForward, forwardTarget, roleMailboxIn, type RoleMailbox } from "./role-mailbox";
import { fromAddress, isPlatformSender } from "./from";
import { prefilterEmail, unreplyableReason } from "./newsletter-filter";
import { explicitDeliverable, extractExplicitPayment } from "./explicit-offer";
import { detectContentRequest, detectServicePitch, hasOfferSignal } from "./service-pitch";
import { isAccountSecurityMail } from "./account-mail";
import { isCreatorLocked } from "@/lib/subscription";
import {
  CONTENT_FETCH_PERMANENT_PREFIX,
  CONTENT_FETCH_RETRYABLE_PREFIX,
  claimDelivery,
} from "./claim";
import { fetchDeadline, intakeDeadline } from "./budget";
import { localeFromLanguage } from "@/lib/i18n/locale-from-language";

/**
 * The §5 intake pipeline, steps 3–5.
 *
 * Runs entirely as service_role. That is not a shortcut: the row it writes has
 * no authenticated user behind it (a company sending mail is not a Green Light
 * account), and it sets ai_evaluation and offered_amount, which RLS withholds
 * from `authenticated` precisely so the rated party cannot write their own
 * rating.
 */

export type IntakeOutcome = {
  /**
   * The first four are stored in inbound_emails.status. "in_progress" never
   * is: it means another execution holds a live claim on this email, nothing
   * was written, and the provider should try again later.
   */
  status: "processed" | "unknown_alias" | "rejected" | "failed" | "in_progress";
  detail: string;
  chatId?: string;
  creatorId?: string;
  /** Screener score, when the delivery got far enough to be screened. */
  spamScore?: number;
  spamReasons?: string[];
};

/** Opening summary posted into the room, from the platform rather than a user. */
/**
 * When the price used the creator's verified YouTube Analytics geography, the
 * model's free-text reasoning can quote it ("46% of your verified audience").
 * Deal rooms are kept after an account closes (Privacy §9), and YouTube API
 * data may not be (YouTube API Services Developer Policies III.D.3/III.E.4,
 * Google's verification review of 2026-11-26), so that reasoning is not
 * stored: the room keeps Green Light's own price and rating, and a note.
 */
export const YOUTUBE_REASONING_NOTE =
  "Priced against your verified YouTube audience. The detailed reasoning is not kept in the deal room, because it can quote your YouTube Analytics figures, which Green Light keeps only in your media kit. Paste the offer into the Manual Analyzer to see it in full.";

export const YOUTUBE_REASONING_NOTE_AR =
  "تم التسعير بناءً على جمهورك الموثّق على يوتيوب. لا نحتفظ بالتفاصيل الكاملة للتحليل في غرفة الصفقة لأنها قد تقتبس أرقام YouTube Analytics الخاصة بك، والتي تحتفظ بها Green Light في ملفك الإعلامي فقط. الصق العرض في المحلّل اليدوي لرؤيته كاملًا.";

/**
 * The first line keeps the English brand prefix in every language: the deal
 * room's stage detection recognises platform messages by it (negotiation.ts,
 * g/dealroom.ts). Everything after it is in the creator's language.
 */
export function summaryMessage(
  evaluation: EvaluationResult,
  offered: number | null,
  attachments: string,
  usedYoutubeData = false,
  locale: string = "en",
): string {
  const ar = locale === "ar";
  const money = (n: number) => `$${n.toLocaleString("en-US")}`;
  const lines = [
    `Deal Co-Pilot — ${evaluation.risk.toUpperCase()}`,
    "",
    offered !== null
      ? ar ? `عرضوا تقريبًا ${money(offered)}.` : `They offered roughly ${money(offered)}.`
      : ar ? "لم يُذكر مبلغ في الرسالة." : "No amount was stated in the message.",
    ar
      ? `السعر الموصى به: ${money(evaluation.recommended_price_usd)} (النطاق العادل ${money(evaluation.price_range_usd.low)}–${money(evaluation.price_range_usd.high)}).`
      : `Recommended: ${money(evaluation.recommended_price_usd)} (fair range ${money(evaluation.price_range_usd.low)}–${money(evaluation.price_range_usd.high)}).`,
    "",
    usedYoutubeData ? (ar ? YOUTUBE_REASONING_NOTE_AR : YOUTUBE_REASONING_NOTE) : evaluation.reasoning,
  ];

  if (evaluation.risk_capped) {
    lines.push(
      "",
      ar
        ? "محتجز عند الأصفر: هذه صفقة عالية القيمة وجغرافيا جمهورك مُدخلة ذاتيًا. اربط تحليلات المنصة لرفع هذا السقف."
        : "Held at yellow: this is a high-value deal and your audience geography is self-reported. Connect platform analytics to lift the cap.",
    );
  }

  if (evaluation.engine === "heuristic") {
    lines.push(
      "",
      ar
        ? "(تقدير قائم على القواعد — تعذّر الوصول إلى محرك الذكاء الاصطناعي، فهذه حسابات على وصولك وتصنيفك وليست قراءة بالذكاء الاصطناعي للعرض.)"
        : "(Rule-based estimate — the AI engine could not be reached, so this is arithmetic on your reach and category rather than an AI reading of the offer.)",
    );
  }

  if (attachments) {
    lines.push("", ar ? "المرفقات في البريد الأصلي:" : "Attachments on the original email:", attachments);
  }

  return lines.join("\n");
}

const CREATOR_COLUMNS =
  "id, role, banned_at, subscription_plan, subscription_expires_at, whatsapp_number, whatsapp_notifications_enabled";

// Mirrors CREATOR_COLUMNS above. Nullability matches public.profiles: the
// WhatsApp flag is NOT NULL with a default, the rest are nullable.
type AliasMatch = {
  id: string;
  role: string | null;
  banned_at: string | null;
  subscription_plan: string | null;
  subscription_expires_at: string | null;
  whatsapp_number: string | null;
  whatsapp_notifications_enabled: boolean;
};

/**
 * The creator an alias belongs to, current alias first.
 *
 * Escaped on both columns: the alias is read off a sender-controlled header,
 * and an unescaped `%` there would match somebody else's alias entirely.
 */
async function findCreatorByAlias(
  admin: ReturnType<typeof createAdminClient>,
  alias: string,
): Promise<AliasMatch | null> {
  const pattern = escapeLikePattern(alias);

  const { data: current } = await admin
    .from("profiles")
    .select(CREATOR_COLUMNS)
    .ilike("inbound_alias", pattern)
    .maybeSingle();
  if (current) return current as AliasMatch;

  const { data: previous } = await admin
    .from("profiles")
    .select(CREATOR_COLUMNS)
    .ilike("previous_inbound_alias", pattern)
    .maybeSingle();
  return (previous as AliasMatch | null) ?? null;
}

export type IntakeDeps = {
  /** Injected so the content fetch can be stubbed; defaults to Resend. */
  fetchContent?: typeof fetchReceivedEmail;
  /**
   * When the model must have stopped, measured from the request's arrival
   * (budget.ts). Defaults to a full budget from now.
   */
  deadlineAt?: number;
  /** Injected so role-mailbox forwarding never calls Resend in tests. */
  sendForward?: (msg: { to: string; subject: string; text: string; replyTo: string }) => Promise<{ ok: boolean; error?: string }>;
  /** Overrides ROLE_MAILBOX_FORWARD_TO (tests). */
  forwardTo?: string | null;
  /**
   * Spend gate for unauthenticated inbound work (role forwards, and the paid
   * classifier/evaluation for a new sender). The webhook route supplies the
   * database-backed limiter; absent (tests), nothing is limited.
   */
  limit?: (action: "inbound_role_mail" | "inbound_role_mail_global" | "inbound_new_sender" | "inbound_new_sender_global" | "inbound_offer_free", subject: string) => Promise<boolean>;
};

/** Send one forwarded role-mailbox message through Resend, from the platform address. */
async function sendForwardViaResend(msg: { to: string; subject: string; text: string; replyTo: string }): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY is not configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: fromAddress(), to: [msg.to], reply_to: msg.replyTo, subject: msg.subject, text: msg.text }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? { ok: true } : { ok: false, error: `Resend returned ${res.status}` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.name : "send failed" };
  }
}

/**
 * Process one inbound delivery.
 *
 * `meta` is the webhook's metadata (normalizeInboundEmail). The body and
 * headers are not in it — Resend's webhook never carries them — and are
 * fetched from the Received Emails API below, once the delivery is claimed and
 * the alias resolves to a creator.
 *
 * Idempotency is claimed *first*, by inserting into inbound_emails on
 * Resend's email_id (claim.ts). A unique-violation there means a retry of
 * something already handled, and the whole delivery is a no-op — which is
 * what stops a provider retry minting a second room and a second paid AI call.
 * Two exceptions, both taken over atomically (claim.ts): a delivery that
 * stopped at a retryable content-fetch failure, and a claim old enough that
 * its function must have been killed. A claim that is still live answers
 * "in_progress" so the provider retries later instead of being told the
 * email was handled.
 */
export async function processInboundEmail(
  meta: NormalizedEmail,
  deps: IntakeDeps = {},
): Promise<IntakeOutcome> {
  const admin = createAdminClient();
  const deadlineAt = deps.deadlineAt ?? intakeDeadline(Date.now());
  let email = meta;

  if (!email.providerMessageId) {
    return { status: "rejected", detail: "delivery carried no email id" };
  }

  const alias = findInboundAlias(email.to, ACCEPTED_INBOUND_DOMAINS);
  const key = email.providerMessageId;

  // Claim the delivery before doing any work.
  const claim = await claimDelivery({
    async insertClaim(marker) {
      const { error } = await admin.from("inbound_emails").insert({
        provider_message_id: key,
        to_alias: alias,
        sender_email: email.from,
        // Subject only — never the body (see the table comment in 0008). A
        // screener refusal leaves no deal room and no stored message, so
        // without this the audit row cannot answer "which offer did the
        // filter eat?".
        subject: email.subject ? email.subject.slice(0, 300) : null,
        status: "failed",
        detail: marker,
      });
      return { errorCode: error?.code ?? null, errorMessage: error?.message ?? null };
    },
    async readClaim() {
      const { data } = await admin
        .from("inbound_emails")
        .select("status, detail, created_at, chat_id")
        .eq("provider_message_id", key)
        .maybeSingle();
      return data ?? null;
    },
    async swapDetail(expectedDetail, next) {
      // Compare-and-swap: matches only while the row still holds exactly the
      // status and detail just read, so of two racing redeliveries one wins.
      const { data, error } = await admin
        .from("inbound_emails")
        .update({ detail: next })
        .eq("provider_message_id", key)
        .eq("status", "failed")
        .eq("detail", expectedDetail)
        .select("id");
      return !error && (data?.length ?? 0) === 1;
    },
  });

  // Ids and timings only — never the sender, subject or body.
  if (claim.kind === "duplicate") {
    log.info("inbound.duplicate_ignored", { email_id: key });
    return { status: "processed", detail: "duplicate delivery ignored" };
  }
  if (claim.kind === "in_progress") {
    log.warn("inbound.claim_in_progress", { email_id: key, age_ms: claim.ageMs });
    return { status: "in_progress", detail: "another delivery of this email is being processed" };
  }
  if (claim.kind === "error") {
    return { status: "failed", detail: `could not record delivery: ${claim.message}` };
  }
  if (claim.kind === "reclaimed") {
    log.warn("inbound.claim_reclaimed", {
      email_id: key,
      reason: claim.reason,
      age_ms: claim.ageMs,
      had_room: claim.priorChatId !== null,
    });
  }
  // A run that was killed may already have written part of this delivery.
  const recovering = claim.kind === "reclaimed" && claim.reason === "stale_claim";
  const priorChatId = claim.kind === "reclaimed" ? claim.priorChatId : null;

  /**
   * Records the room on the claim row as soon as it is known, before any
   * message is written. If this run is killed after this point, the run that
   * reclaims the row appends to this room instead of opening a second one.
   */
  const checkpoint = async (chatId: string) => {
    await admin.from("inbound_emails").update({ chat_id: chatId }).eq("provider_message_id", key);
  };

  // Only a decided outcome is ever stored; "in_progress" returns before here.
  const finish = async (
    outcome: IntakeOutcome & { status: Exclude<IntakeOutcome["status"], "in_progress"> },
  ): Promise<IntakeOutcome> => {
    await admin
      .from("inbound_emails")
      .update({
        status: outcome.status,
        detail: outcome.detail,
        creator_id: outcome.creatorId ?? null,
        chat_id: outcome.chatId ?? null,
        spam_score: outcome.spamScore ?? null,
        spam_reasons: outcome.spamReasons ?? null,
      })
      .eq("provider_message_id", key);
    return outcome;
  };

  if (!email.from) {
    return finish({ status: "rejected", detail: "no usable sender address" });
  }
  // Pinned to the webhook's sender, which claimed the row and is what every
  // later step (threading, WHOIS, the room's sender) keys on.
  const sender: string = email.from;
  // Mail to a published role mailbox (support@, privacy@ …) is not an offer:
  // forward it to the operator inbox instead of rejecting it unread.
  const role: RoleMailbox | null = alias ? null : roleMailboxIn(email.to);
  if (role) {
    const target = deps.forwardTo !== undefined ? deps.forwardTo : forwardTarget();
    if (!target) {
      log.error("inbound.role_mailbox_unrouted", { mailbox: role });
      return finish({
        status: "rejected",
        detail: `${role}@ mail received, but ROLE_MAILBOX_FORWARD_TO is not set: nothing was forwarded (the original stays in Resend)`,
      });
    }
    if (deps.limit && !((await deps.limit("inbound_role_mail", sender)) && (await deps.limit("inbound_role_mail_global", "all")))) {
      log.warn("inbound.role_mailbox_rate_limited", { mailbox: role });
      return finish({ status: "rejected", detail: "role mailbox forward skipped: rate limited" });
    }
    const got = await (deps.fetchContent ?? fetchReceivedEmail)(key, { deadlineAt: fetchDeadline(Date.now(), deadlineAt) });
    if (!got.ok) {
      log.warn("inbound.role_mailbox_fetch_failed", { mailbox: role, reason: got.reason, retryable: got.retryable });
      return finish(
        got.retryable
          ? { status: "failed", detail: `${CONTENT_FETCH_RETRYABLE_PREFIX} ${got.reason}` }
          : { status: "rejected", detail: `${CONTENT_FETCH_PERMANENT_PREFIX} ${got.reason}` },
      );
    }
    const full = mergeReceivedEmail(meta, got.email);
    const fwd = buildForward({
      role,
      from: sender,
      fromName: full.fromName,
      subject: full.subject,
      text: full.text,
      attachmentNames: full.attachments.map((a) => a.filename),
    });
    const sent = await (deps.sendForward ?? sendForwardViaResend)({ to: target, ...fwd });
    if (!sent.ok) {
      log.error("inbound.role_mailbox_forward_failed", { mailbox: role, reason: sent.error ?? "unknown" });
      return finish({ status: "rejected", detail: `${role}@ mail could not be forwarded: ${sent.error ?? "send failed"}` });
    }
    return finish({ status: "processed", detail: `${role}@ mail forwarded to the operator inbox` });
  }

  if (!alias) {
    return finish({
      status: "rejected",
      detail: `no recipient on an accepted inbound domain (${ACCEPTED_INBOUND_DOMAINS.join(", ")})`,
    });
  }

  // §5.4: identify the creator by the alias — the one they hold now, or the
  // one they were issued before a rotation and still have in their Gmail
  // forwarding rule.
  //
  // Two queries rather than one .or(): a PostgREST filter string is parsed,
  // and the alias comes off a sender-controlled header that may legally
  // contain a comma or a parenthesis. The second query only runs for a
  // delivery the current column did not match.
  const creator = await findCreatorByAlias(admin, alias);

  if (!creator) {
    return finish({ status: "unknown_alias", detail: `alias ${alias} matched no account` });
  }
  if (creator.role !== "creator") {
    return finish({ status: "rejected", detail: "alias belongs to a non-creator account" });
  }
  // A creator's own mailbox receives a BCC copy of each relayed reply
  // (outbound.ts), and their Gmail forwarding rule sends it back here. It is
  // our own mail, not an offer: opening a room for it would invent a deal.
  if (isPlatformSender(sender)) {
    return finish({ status: "rejected", detail: "platform's own mail (creator copy)", creatorId: creator.id });
  }
  // 2027-01-02: offers forwarded to the alias are analysed for every creator,
  // subscribed or not; a creator without a subscription has a daily limit on
  // new offers (below, after the screen), not a refusal.
  if (creator.banned_at) {
    return finish({
      status: "rejected",
      detail: "account is suspended",
      creatorId: creator.id,
    });
  }

  // §5.3: the webhook carries metadata only. Fetched here — after the alias
  // resolved to an active creator, so mail for nobody costs no API call, and
  // before the screener, which needs the real headers and body.
  const fetched = await (deps.fetchContent ?? fetchReceivedEmail)(key, {
    deadlineAt: fetchDeadline(Date.now(), deadlineAt),
  });
  if (!fetched.ok) {
    // Status code and reason only: never the provider's response body. A
    // permanent failure is an error: nothing will retry it, and no creator
    // screen shows it, so the log line is the only place it surfaces.
    (fetched.retryable ? log.warn : log.error)("inbound.content_fetch_failed", {
      email_id: key,
      retryable: fetched.retryable,
      reason: fetched.reason,
      status: fetched.status,
      attempts: fetched.attempts,
    });
    return finish(
      fetched.retryable
        ? {
            // "failed" makes the route answer 5xx so the provider redelivers,
            // and the prefix is what lets that redelivery reclaim this row.
            status: "failed",
            detail: `${CONTENT_FETCH_RETRYABLE_PREFIX} ${fetched.reason}`,
            creatorId: creator.id,
          }
        : {
            status: "rejected",
            detail: `${CONTENT_FETCH_PERMANENT_PREFIX} ${fetched.reason}`,
            creatorId: creator.id,
          },
    );
  }
  email = mergeReceivedEmail(meta, fetched.email);

  // 0068: keep the email's Message-ID so the creator's in-app answer threads
  // onto it in the company's inbox (threading.ts). Best-effort: a database
  // without 0068 rejects the columns, and that must never stop an offer.
  const anchor = threadAnchorFromHeaders(email.headers, email.rfcMessageId);
  if (anchor.messageId) {
    const { error: anchorError } = await admin
      .from("inbound_emails")
      .update({ rfc_message_id: anchor.messageId, rfc_references: anchor.references })
      .eq("provider_message_id", key);
    if (anchorError) log.warn("inbound.thread_anchor_not_saved", { email_id: key, code: anchorError.code ?? null });
  }

  // Gmail's forwarding confirmation is setup mail, not an offer (D4): no room,
  // no evaluation, no deal alert, and its link is never visited by the server.
  // The held panel shows the creator the code or the link
  // (gmail-confirmation.ts), and a push tells them it is there.
  if (
    isGmailForwardingConfirmation({
      from: sender,
      subject: email.subject,
      text: email.text,
      headers: email.headers,
      authentication: fetched.email.authentication,
    })
  ) {
    const outcome = await finish({
      status: "rejected",
      // The link's path (host fixed in code) and the requesting address ride
      // in `detail` so the held panel can offer "Approve in Gmail".
      detail: encodeConfirmationDetail(
        confirmationLinkPathFromText(email.text),
        confirmationRequesterFromText(email.text),
      ),
      creatorId: creator.id,
    });
    pushForwardingConfirmation(creator.id);
    return outcome;
  }

  // A sign-in code, password reset or security alert is never an offer, and
  // its subject is often the code itself. Refused before anything is stored:
  // no room, no message, no notification, no held-panel entry (no score), and
  // the subject the claim row recorded is cleared (account-mail.ts).
  if (isAccountSecurityMail({ from: sender, subject: email.subject, bodyText: email.text })) {
    log.info("inbound.account_mail_skipped", { email_id: key, creator_id: creator.id });
    await admin.from("inbound_emails").update({ subject: null }).eq("provider_message_id", key);
    return finish({
      status: "rejected",
      detail: ACCOUNT_MAIL_DETAIL,
      creatorId: creator.id,
    });
  }

  const offerText = buildOfferText(email);
  if (!offerText) {
    return finish({
      status: "rejected",
      // Shared with held.ts, which allowlists on it to show this to the creator.
      detail: EMPTY_BODY_DETAIL,
      creatorId: creator.id,
    });
  }

  // The screen runs here, before anything is spent and before any of the
  // message is written anywhere: an evaluation, a WHOIS lookup, a Safe
  // Browsing call and a WhatsApp alert all hang off the branch below, and a
  // newsletter should cost none of them.
  //
  // `offerText` rather than the raw body so the screener reads what the
  // evaluator would — subject line and any text attachment included, which is
  // where a rate card's sponsorship wording often is.
  // An existing open thread with this sender is a continuing negotiation, not
  // a new deal. 'paid' is excluded: a settled deal is closed, and a later mail
  // from the same sponsor is a fresh offer. Read first because the mailing
  // filter below must not cut off a negotiation already under way.
  const { data: existing } = await admin
    .from("deal_chats")
    .select("id, deal_status")
    .eq("creator_id", creator.id)
    .ilike("sender_email", escapeLikePattern(sender))
    .neq("deal_status", "paid")
    .order("created_at", { ascending: false })
    .limit(1);

  const openChat = existing?.[0] ?? null;

  // An open room only exempts a mail from the filters below when it is a real
  // negotiation: the creator has written in it, or moved its status on. A room
  // nobody answered (often one opened for a newsletter before the filters
  // existed) would otherwise wave every later mailing from that sender through
  // as a "continuing" deal, with a notification each time.
  let engagedChat: { id: string; deal_status: string | null } | null = null;
  if (openChat) {
    if (openChat.deal_status && openChat.deal_status !== "new") engagedChat = openChat;
    else {
      const { data: mine } = await admin
        .from("messages")
        .select("id")
        .eq("chat_id", openChat.id)
        .eq("sender_id", creator.id)
        .limit(1);
      if (mine?.length) engagedChat = openChat;
    }
  }
  // A reply inside a room nobody answered yet (a sponsor following up) still
  // continues it; a fresh, unrelated mail from the same sender does not.
  const isThreadReply = /^\s*(?:re|aw|sv|رد)\s*:/i.test(email.subject ?? "") || !!email.headers?.["in-reply-to"];
  const continuing = engagedChat ?? (openChat && isThreadReply ? openChat : null);

  // Mass mail is refused before anything else is spent or stored: no model
  // call, no WHOIS, no deal room (newsletter-filter.ts). The one exception is
  // a sponsor we are already negotiating with, whose CRM may stamp follow-ups
  // with a List-Unsubscribe header; an address that cannot receive replies is
  // never excepted, because a negotiation cannot continue with it.
  const prefilter = prefilterEmail({
    from: sender,
    subject: email.subject,
    bodyText: offerText,
    headers: email.headers,
  });
  if (prefilter.skip && !(continuing && !unreplyableReason(sender))) {
    log.info("inbound.mailing_skipped", { email_id: key, creator_id: creator.id, reasons: prefilter.reasons });
    return finish({
      status: "rejected",
      detail: `screened out: ${prefilter.reasons.join("; ")}`,
      creatorId: creator.id,
      spamScore: 0,
      spamReasons: prefilter.reasons,
    });
  }

  const screen = screenInboundEmail({
    subject: email.subject,
    bodyText: offerText,
    from: sender,
    headers: email.headers,
  });

  if (screen.verdict === "reject") {
    // Nothing is created: no deal room, no message row, no violation log.
    // What remains is this audit row — sender, alias, subject, score and the
    // rules that fired — which is what makes a false positive recoverable
    // instead of a mystery. See 0021's comment for why the subject is kept.
    return finish({
      status: "rejected",
      detail: `screened out: ${screen.reasons.join("; ") || "no sponsorship signal"}`,
      creatorId: creator.id,
      spamScore: screen.score,
      spamReasons: screen.reasons,
    });
  }

  // A NEW deal room is only opened for a personal offer. A continuing thread
  // (one the creator engaged in, or a reply inside an open room) or the
  // recovery of a run that already made its room (priorChatId) is not
  // classified again. Fail closed: if the model cannot
  // answer, no deal is created; the delivery is held, shown to the creator, and
  // the Manual Analyzer still works. A guess here would put newsletters back.
  let classification: Awaited<ReturnType<typeof classifyInboundEmail>> | null = null;
  if (!priorChatId && !engagedChat) {
    // Someone selling TO the creator (an editor, a thumbnail designer, a growth
    // service) is not a deal, however often it says "collaboration". Held
    // here, before the paid call, only when nothing in it says the creator
    // would be paid (service-pitch.ts). Listed in the held panel, never lost.
    const pitch = detectServicePitch({ subject: email.subject, bodyText: offerText });
    if (pitch.pitch) {
      const why = `sells a service to the creator (${pitch.reasons.join(", ")})`;
      log.info("inbound.not_an_offer", { email_id: key, creator_id: creator.id, category: "service_pitch" });
      return finish({
        status: "rejected",
        detail: `classified as service_pitch: ${why}`,
        creatorId: creator.id,
        spamScore: screen.score,
        spamReasons: [...screen.reasons, `judged service_pitch: ${why}`],
      });
    }
    // Another creator or a clip channel asking to re-upload, clip or react to
    // the creator's content: polite, often says "تعاون", never a sponsorship.
    const request = detectContentRequest({ subject: email.subject, bodyText: offerText });
    if (request.pitch) {
      const why = request.reasons.join(", ");
      log.info("inbound.not_an_offer", { email_id: key, creator_id: creator.id, category: "content_request" });
      return finish({
        status: "rejected",
        detail: `classified as other: ${why}`,
        creatorId: creator.id,
        spamScore: screen.score,
        spamReasons: [...screen.reasons, `judged other: ${why}`],
      });
    }
  }
  if (!priorChatId && !continuing) {
    // Paid work for a stranger: bound it per creator and for the whole platform.
    if (deps.limit && !((await deps.limit("inbound_new_sender", creator.id)) && (await deps.limit("inbound_new_sender_global", "all")))) {
      log.warn("inbound.rate_limited", { email_id: key, creator_id: creator.id });
      return finish({
        status: "rejected",
        detail: "held: too many new senders in a short time",
        creatorId: creator.id,
        spamScore: screen.score,
        spamReasons: [...screen.reasons, "held: too many new senders in a short time"],
      });
    }
    try {
      classification = await classifyInboundEmail(
        { from: sender, subject: email.subject, bodyText: offerText },
        { deadlineAt },
      );
    } catch (error) {
      log.error("inbound.classify_failed", { email_id: key, creator_id: creator.id, error });
      return finish({
        status: "rejected",
        detail: CLASSIFIER_UNAVAILABLE_DETAIL,
        creatorId: creator.id,
        spamScore: screen.score,
        spamReasons: [...screen.reasons, "could not be checked: the AI engine was unavailable"],
      });
    }
    if (classification.category !== "personal_offer") {
      log.info("inbound.not_an_offer", { email_id: key, creator_id: creator.id, category: classification.category });
      return finish({
        status: "rejected",
        detail: `classified as ${classification.category}: ${classification.reason}`,
        creatorId: creator.id,
        spamScore: screen.score,
        spamReasons: [...screen.reasons, `judged ${classification.category}: ${classification.reason}`],
      });
    }
    // The model said "offer". A real sponsorship also names who is behind it
    // and either offers payment, asks for content or uses the words a brand
    // offer uses. The sender's address is never part of this: a brand's rep
    // writing from Gmail passes on content alone. What fails is held, listed in
    // the held panel and still pasteable into the Manual Analyzer.
    const unnamed = classification.brand_named === false;
    const noAsk = !classification.payment_offered && !classification.deliverable_named && !hasOfferSignal({ subject: email.subject, bodyText: offerText });
    if (unnamed || noAsk) {
      const why = unnamed ? "names no brand, product or company behind the offer" : "offers no payment, asks for no content and reads as no brand offer";
      log.info("inbound.not_an_offer", { email_id: key, creator_id: creator.id, category: "weak_offer" });
      return finish({
        status: "rejected",
        detail: `classified as other: ${why}`,
        creatorId: creator.id,
        spamScore: screen.score,
        spamReasons: [...screen.reasons, `judged other: ${why}`],
      });
    }
  }

  // Free tier (lib/billing/free-tier.ts): a creator without an active
  // subscription gets FREE_EMAIL_OFFERS_PER_DAY new offers analysed a day.
  // Counted only for a new sender that passed every check above, so spam and
  // replies in an open room never use it up. Over the limit the mail is held,
  // the same way as the burst limit above, and can still be pasted into the
  // analyzer.
  if (!priorChatId && !continuing && isCreatorLocked(creator) && deps.limit && !(await deps.limit("inbound_offer_free", creator.id))) {
    log.info("inbound.free_daily_limit", { email_id: key, creator_id: creator.id });
    return finish({
      status: "rejected",
      detail: "held: free daily limit of new offers reached",
      creatorId: creator.id,
      spamScore: screen.score,
      spamReasons: [...screen.reasons, "held: free daily limit of new offers reached"],
    });
  }

  // Price and deliverable are filled only when the mail EXPLICITLY offers
  // payment / asks for specific content. Otherwise they stay empty: a figure
  // taken from marketing text anchors the whole negotiation on nothing.
  const offered = classification?.payment_offered ? extractExplicitPayment(offerText) : null;
  const dealType = classification ? explicitDeliverable(offerText, classification.deliverable_named) : null;
  // The evaluator needs some type; the deal itself stores only an explicit one.
  const sponsorshipType: SponsorshipType = dealType ?? "other";

  // §6: mask before anything is persisted. An inbound offer is exactly where a
  // sponsor's direct WhatsApp arrives, and it must not reach the database raw.
  const masked = maskSensitiveData(
    [email.subject, offerText].filter(Boolean).join("\n\n"),
  );

  let chatId: string;
  // The earlier run's room, when it recorded one, wins over the thread lookup:
  // it is this email's room even if the thread has since been marked paid.
  const reusedChatId = priorChatId ?? openChat?.id ?? null;

  if (reusedChatId) {
    chatId = reusedChatId;
    await checkpoint(chatId);
  } else {
    // Build the §7.4 payload from the creator's strongest media kit.
    const { data: kits } = await admin
      .from("media_kits")
      .select("*")
      .eq("creator_id", creator.id)
      .order("avg_views", { ascending: false })
      .limit(1);

    const kit = kits?.[0];
    // Verified only while fresh: older than 30 days counts as unverified (G1).
    const audienceVerified = isVerifiedGeoFresh(kit);

    // Priced, security-checked and spam-classified independently — none of
    // the three should delay or block another, and a failure in the security
    // check (or a hiccup in the classifier, which never throws) must never
    // stop a real offer from becoming a deal room.
    const [evaluation, security] = await Promise.all([
      evaluateOffer({
        // Synced reach first, the follower count and the creator's own price (rate-card.ts).
        ...kitPricingFields(kit, sponsorshipType),
        avg_ccv: kit?.avg_ccv ?? null,
        engagement_rate: kit?.engagement_rate ?? null,
        content_category: kit?.content_category ?? null,
        content_language: kit?.content_language ?? null,
        declared_top_countries: (kit?.declared_top_countries as CountryShare[] | null) ?? null,
        // Never pass verified geography through unless the row actually says so.
        verified_top_countries: audienceVerified
          ? ((kit?.verified_top_countries as CountryShare[] | null) ?? null)
          : null,
        audience_verified: audienceVerified,
        sponsorship_type: sponsorshipType,
        offered_amount_usd: offered, // §7.4 high-value test
        // No browser here: the creator's channel language stands in for the site language.
        locale: localeFromLanguage(kit?.content_language),
        target_countries: null, // an emailed offer rarely states them
        offer_text: offerText,
      }, { deadlineAt }),
      runSecurityCheck(sender, offerText).catch(() => null),
    ]);


    // Who is this sender? Pure rules over the mail plus the lookups already
    // made above; stored inside security_check so no schema change is needed.
    const senderDomain = domainOf(sender);
    let priorPaidDeals = 0;
    if (senderDomain) {
      const { count } = await admin
        .from("deal_chats")
        .select("id", { count: "exact", head: true })
        .eq("creator_id", creator.id)
        .eq("deal_status", "paid")
        .ilike("sender_email", `%@${escapeLikePattern(senderDomain)}`);
      priorPaidDeals = count ?? 0;
    }
    const whoisCreated = security?.whois?.createdAt ? Date.parse(security.whois.createdAt) : NaN;
    const sponsor = judgeSponsor({
      from: sender,
      subject: email.subject,
      bodyText: offerText,
      domainAgeDays: Number.isFinite(whoisCreated)
        ? Math.max(0, Math.floor((Date.now() - whoisCreated) / 86_400_000))
        : null,
      flaggedByLookup: security?.safeBrowsing?.flagged === true,
      priorPaidDeals,
    });
    const securityStored = {
      ...(security ?? { domain: senderDomain ?? sender, safeBrowsing: null, whois: null, trustScore: null, reasons: [] }),
      sponsorVerdict: sponsor,
    };

    const { data: chat, error: chatError } = await admin
      .from("deal_chats")
      .insert({
        creator_id: creator.id,
        company_id: null, // the sender has no platform account
        sender_email: sender,
        deal_status: "new",
        offered_amount: offered,
        recommended_price_usd: evaluation.recommended_price_usd,
        // A sender judged "avoid" is never rated better than red (§1: scam-
        // shaped offers reach the creator rated red rather than vanish).
        ai_evaluation: sponsor.verdict === "avoid" ? "red" : evaluation.risk,
        sponsorship_type: dealType,
        target_countries: null,
        security_check: securityStored,
        is_likely_sponsorship: screen.verdict === "accept",
      })
      .select("id")
      .single();

    if (chatError || !chat) {
      return finish({
        status: "failed",
        detail: `could not create deal room: ${chatError?.message ?? "unknown"}`,
        creatorId: creator.id,
        spamScore: screen.score,
        spamReasons: screen.reasons,
      });
    }

    chatId = chat.id;
    await checkpoint(chatId);

    notifyNewDeal(
      creator,
      offered !== null
        ? `New offer from ${sender} — $${offered.toLocaleString("en-US")}.`
        : `New offer from ${sender}.`,
    );
    pushNewDeal(creator.id);

    // The opening summary, posted by the platform. sender_id is null because
    // no user wrote it — the room renders that as a system message.
    await admin.from("messages").insert({
      chat_id: chatId,
      sender_id: null,
      message_text: summaryMessage(
        evaluation,
        offered,
        summarizeAttachments(email.attachments),
        audienceVerified,
        localeFromLanguage(kit?.content_language),
      ),
      is_masked: false,
    });
  }

  // Recovering a killed run: it may already have stored this offer. The
  // content is fetched again from Resend, so the masked text is identical, and
  // a platform-authored message with exactly that text in this room is that
  // earlier write. Only on recovery: a sponsor who sends the same words twice
  // in two separate emails gets both.
  let alreadyStoredId: string | null = null;
  if (recovering) {
    const { data: recent } = await admin
      .from("messages")
      .select("id, message_text")
      .eq("chat_id", chatId)
      .is("sender_id", null)
      .order("created_at", { ascending: false })
      .limit(20);
    alreadyStoredId =
      (recent ?? []).find((m) => m.message_text === masked.maskedText)?.id ?? null;
  }

  // The offer itself, masked, attributed to the sender rather than a user.
  const { data: inserted, error: messageError } = alreadyStoredId
    ? { data: { id: alreadyStoredId }, error: null }
    : await admin
        .from("messages")
        .insert({
          chat_id: chatId,
          sender_id: null,
          message_text: masked.maskedText,
          is_masked: masked.isMasked,
        })
        .select("id")
        .single();

  if (messageError || !inserted) {
    return finish({
      status: "failed",
      detail: `could not store the message: ${messageError?.message ?? "unknown"}`,
      creatorId: creator.id,
      chatId,
      spamScore: screen.score,
      spamReasons: screen.reasons,
    });
  }

  // A sponsor writing again into a negotiation already open is the event a
  // creator most needs to hear about (a counter, an answer, a deadline), and
  // it opened no new room so nothing above alerted them. Not on a recovered
  // delivery: that one was announced by the run that stored it.
  if (openChat && !priorChatId && !alreadyStoredId) pushNewMessage(creator.id, chatId);

  // §6 wants the record even when the contact details were the sender's, not
  // the creator's — the log is attributed to the creator whose room it entered,
  // and the excerpt is the already-masked text.
  // On recovery the earlier run may have logged this message already.
  const { data: loggedBefore } =
    masked.isMasked && alreadyStoredId
      ? await admin.from("violation_logs").select("id").eq("message_id", alreadyStoredId).limit(1)
      : { data: [] as { id: string }[] };

  if (masked.isMasked && !loggedBefore?.length) {
    await admin.from("violation_logs").insert({
      profile_id: creator.id,
      chat_id: chatId,
      message_id: inserted.id,
      matched_rules: masked.matched,
      redacted_excerpt: `[inbound email from ${sender}] ${masked.maskedText.slice(0, 400)}`,
    });
  }

  return finish({
    status: "processed",
    detail: reusedChatId
      ? recovering
        ? "recovered an interrupted delivery into its deal room"
        : "appended to an open deal room"
      : `created a deal room${screen.verdict === "flag" ? " (flagged as possible spam)" : ""}`,
    creatorId: creator.id,
    chatId,
    spamScore: screen.score,
    spamReasons: screen.reasons,
  });
}
