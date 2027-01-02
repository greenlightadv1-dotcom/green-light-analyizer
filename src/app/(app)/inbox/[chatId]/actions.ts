"use server";

import { revalidatePath } from "next/cache";
import { maskSensitiveData } from "@/lib/mask";
import { log } from "@/lib/log";
import { completeDealUrl } from "@/lib/deals/deal-link-server";
import { relayMessageToCompany } from "@/lib/email/outbound";
import { loadRelayThread } from "@/lib/email/relay-thread";
import { processRelay } from "@/lib/email/relay-queue";
import { relayIdempotencyKey } from "@/lib/email/relay-lifecycle";
import { generateReplyDraft } from "@/lib/ai/reply-draft";
import { voiceLine } from "@/lib/style/profile";
import { loadStyle } from "@/lib/style/server";
import { loadVoice } from "@/lib/style/voice-server";
import { voiceReplyLine } from "@/lib/style/voice";
import { pushDealStatus, pushNewMessage } from "@/lib/push/notify";
import { generateCompanyProfile } from "@/lib/ai/company-intel";
import type { CompanyProfile } from "@/lib/ai/company-intel-types";
import { normalizeSecurityCheck } from "@/lib/deals/intel-shape";
import { buildReplyTemplate } from "@/lib/deals/reply-template";
import { isFreeEmailDomain } from "@/lib/deals/company-intelligence";
import { extractDomain } from "@/lib/security/check";
import { consumeGlobalBudget, consumeRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireProfile } from "@/lib/auth";
import { markChatRead } from "@/lib/notifications/badges";
import { getDealChat, latestIncomingMessage, listMessages } from "@/lib/deals/queries";
import { draftIsAcceptable, readPrivateMinimum } from "@/lib/deals/negotiation";
import { planNegotiation, type NegotiationAnalysis } from "@/lib/deals/negotiation-context";
import type { DealStatus } from "@/lib/types/database";
import { OK, fail as failWith, type ActionResult } from "@/lib/ui/action-result";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { serverText } from "@/lib/i18n/request-locale";
import { firstContactBlock } from "@/lib/email/first-contact";
import { firstContactHistory, hasWrittenToCreator } from "@/lib/email/first-contact-server";
import { dealHarm } from "@/lib/deals/harm";
import { unreplyableReason } from "@/lib/email/newsletter-filter";

export type SendMessageState = {
  /** True once a send has actually gone through, so a caller can say so. */
  sent: boolean;
  error: string | null;
  /** Set when the §6 filter stripped something. Shown as a hard warning. */
  violation: { rules: string[] } | null;
  /**
   * Set when the message was stored but could not be emailed to the company.
   * Surfaced rather than swallowed: a creator who believes they replied, to a
   * company that never heard from them, is how a deal dies unexplained.
   */
  relayFailed: boolean;
  /**
   * Set when nothing was stored or sent yet: this would be the first email to
   * an address the creator typed (Manual Analyzer), so they confirm it first.
   */
  confirm?: { address: string; text: string } | null;
  /** The words back, when a first email was refused, so they are not lost. */
  unsentText?: string;
};

const MAX_MESSAGE_LENGTH = 4000;

/**
 * Send a message into a Deal Chat Room — CLAUDE.md §6.
 *
 * The order of operations here is the whole point of the feature:
 *
 *   1. Confirm the caller is a party to the room (RLS would refuse anyway;
 *      this is the readable check and gives a real error message).
 *   2. Run the §6.1 mask SERVER-SIDE, before anything is persisted, so raw
 *      contact details never touch the database or a company's client.
 *   3. Persist only the masked text.
 *   4. If the filter fired, record it in violation_logs for admin review with
 *      the rules that matched and the REDACTED excerpt (§6).
 *
 * Writes go through the service role because the RLS column grants withhold
 * `is_masked` from `authenticated` on purpose: whether a message was masked is
 * the server's finding about the sender, not something the sender may assert.
 */
export async function sendMessage(
  _prev: SendMessageState,
  formData: FormData,
): Promise<SendMessageState> {
  const profile = await requireProfile();

  const chatId = String(formData.get("chat_id") ?? "");
  const raw = String(formData.get("message_text") ?? "").trim();

  const fail = (error: string): SendMessageState => ({
    sent: false,
    error,
    violation: null,
    relayFailed: false,
  });

  if (!chatId) return fail("Missing conversation.");
  if (!raw) return fail("Write a message first.");
  if (raw.length > MAX_MESSAGE_LENGTH) {
    return fail(`Messages are limited to ${MAX_MESSAGE_LENGTH} characters.`);
  }

  // RLS already scopes this read to rooms the caller is a party to.
  const chat = await getDealChat(chatId);
  if (!chat) return fail("That conversation is not available.");

  // A no-reply or newsletter address can never read the answer, and the relay
  // would only bounce. Refused here as well as hidden in the UI.
  if (!chat.company_id && chat.creator_id === profile.id && unreplyableReason(chat.sender_email)) {
    return fail("actionErrors.replyBlocked");
  }

  // Each message can become a relayed platform email (Resend's free tier is
  // 3,000/month) and lands in the other party's thread, so sending has a
  // ceiling well above a real conversation's pace.
  const limit = await consumeRateLimit("message_send", profile.id);
  if (!limit.allowed) return fail(limit.message);

  const { maskedText, isMasked, matched } = maskSensitiveData(raw);

  const admin = createAdminClient();

  // A Manual Analyzer room's address is whatever the creator typed. Until it
  // has written to them, the platform sends it one confirmed, limited email
  // (lib/email/first-contact.ts). Decided before anything is stored, so a
  // message in the thread is always one that was meant to leave.
  const shouldRelay = chat.creator_id === profile.id && !chat.company_id;
  let firstContact = false;
  if (shouldRelay) {
    const refuse = (reason: string): SendMessageState => ({ ...fail(`firstEmail.${reason}`), unsentText: raw });
    const known = await hasWrittenToCreator(admin, profile.id, chatId, chat.sender_email);
    if (known === null) return refuse("unavailable");
    if (!known) {
      firstContact = true;
      const lookUp = async () => {
        const history = await firstContactHistory(admin, profile.id, chat.sender_email);
        return history
          ? firstContactBlock({ address: chat.sender_email, risky: dealHarm(chat) !== null, text: maskedText, ...history })
          : "unavailable";
      };
      const block = await lookUp();
      if (block) return refuse(block);
      if (formData.get("confirm_email") !== "1") {
        return { sent: false, error: null, violation: null, relayFailed: false, confirm: { address: chat.sender_email, text: raw } };
      }
      // One at a time per creator: two presses at once cannot both pass the
      // "nothing sent yet" check, which is read again once the lock is held.
      if (!(await consumeRateLimit("analyzer_first_email_lock", profile.id)).allowed) return refuse("busy");
      const again = await lookUp();
      if (again) return refuse(again);
      if (!(await consumeRateLimit("analyzer_first_email", profile.id)).allowed) return refuse("limit");
      if (!(await consumeGlobalBudget("analyzer_first_email_global", 50))) return refuse("unavailable");
    }
  }

  const { data: inserted, error } = await admin
    .from("messages")
    .insert({
      chat_id: chatId,
      sender_id: profile.id,
      message_text: maskedText, // never `raw` — §6, §12
      is_masked: isMasked,
    })
    .select("id")
    .single();

  if (error) return fail("actionErrors.messageNotSent");

  if (isMasked) {
    // §6: log which rule matched, redacted, for admin review — in addition to
    // blocking it in real time. A failure to log must not silently pass: the
    // message is already masked and stored, so surface it rather than swallow.
    const { error: logError } = await admin.from("violation_logs").insert({
      profile_id: profile.id,
      chat_id: chatId,
      message_id: inserted.id,
      matched_rules: matched,
      redacted_excerpt: maskedText.slice(0, 500),
    });

    if (logError) {
      log.error("violation_log.insert_failed", { chat_id: chatId, message_id: inserted.id, error: logError });
    }
  }

  // §6: relay the reply to the company as platform email — but only when
  // there is actually an external inbox to relay to. The email relay exists
  // for a sponsor who is not a Green Light account: a company_id on the room
  // means the other party is signed in and already reading this thread here,
  // so emailing them a copy of their own conversation would be redundant at
  // best (and, for a message the company itself just sent, would mean
  // emailing them their own words back). Company-side access (§3) made that
  // case real; before it, every room's company_id was always null, and this
  // branch always ran — this is a change in *when* it fires, not the relay
  // logic itself.
  // Whether it may be emailed at all was settled above, before it was stored.
  let relayFailed = false;
  if (shouldRelay) {
    // 0036: the message enters the relay lifecycle (queued → sent / retryable
    // / permanent), so a failure is retried instead of being lost.
    const { error: queueError } = await admin.from("messages").update({ relay_status: "queued" }).eq("id", inserted.id);
    if (!queueError) {
      const outcome = await processRelay(inserted.id);
      relayFailed = outcome !== "sent";
    } else if (firstContact) {
      // Only the relay queue adds the stop link a first email must carry.
      relayFailed = true;
    } else {
      // A database without 0036: the single attempt from before, still recorded.
      const thread = await loadRelayThread(admin, chatId);
      const relay = await relayMessageToCompany({
        to: chat.sender_email,
        subject: thread.subject,
        threadHeaders: thread.headers,
        body: maskedText,
        creatorDisplayName: profile.full_name,
        // The reply path back into the platform. Never profile.primary_email.
        creatorAlias: profile.inbound_alias,
        creatorCopyTo: profile.primary_email,
        idempotencyKey: relayIdempotencyKey(inserted.id),
        dealLinkUrl: completeDealUrl(chatId),
      });
      const { error: recordError } = await admin
        .from("messages")
        .update(relay.ok ? { relayed_at: new Date().toISOString(), relay_error: null } : { relay_error: relay.error.slice(0, 500) })
        .eq("id", inserted.id);
      if (recordError) log.error("relay.outcome_not_recorded", { chat_id: chatId, message_id: inserted.id, relayed: relay.ok, error: recordError });
      if (!relay.ok) {
        log.error("relay.failed", { chat_id: chatId, message_id: inserted.id, reason: relay.error });
        relayFailed = true;
      }
    }
  }

  // Notify the other in-app party (if any) on their devices. An email/manual
  // room has no company_id, so the sponsor is reached by the relay above, not
  // push; and we never push the sender their own message.
  const inAppRecipient = profile.id === chat.creator_id ? chat.company_id : chat.creator_id;
  if (inAppRecipient && inAppRecipient !== profile.id) pushNewMessage(inAppRecipient, chatId);

  revalidatePath(`/inbox/${chatId}`);

  return {
    sent: true,
    error: null,
    violation: isMasked ? { rules: matched } : null,
    relayFailed,
  };
}

const NEGOTIABLE: DealStatus[] = ["new", "negotiating", "agreed", "disputed"];

/**
 * Move a deal along — the escrow state machine of §12, enforced here and only
 * here. Since migration 0022 no signed-in client can write deal_chats at all,
 * so this action (service role) is the single gate:
 *
 *  - a party (creator or company) moves between the NEGOTIABLE states;
 *  - only an admin marks a deal 'paid', once escrow has cleared;
 *  - a paid deal is the settlement record, so no party can move it again —
 *    a problem after payment goes to support, like every payment matter (§4).
 */
export async function updateDealStatus(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const profile = await requireProfile();
  const isAdmin = profile.role === "admin";

  const chatId = String(formData.get("chat_id") ?? "");
  const status = String(formData.get("deal_status") ?? "") as DealStatus;

  const allowed = isAdmin ? [...NEGOTIABLE, "paid"] : NEGOTIABLE;
  if (!chatId) return failWith("ui.errors.invalid");
  if (!allowed.includes(status)) return failWith("dealStatus.errors.notAllowed");

  // RLS scopes this read to the parties and admins.
  const chat = await getDealChat(chatId);
  if (!chat) return failWith("ui.errors.notFound");
  if (chat.deal_status === "paid" && !isAdmin) return failWith("dealStatus.errors.locked");

  const admin = createAdminClient();
  let update = admin.from("deal_chats").update({ deal_status: status }).eq("id", chatId);
  // Repeated in the write itself, so an admin marking the deal paid between
  // the read above and this line cannot be overwritten by a party.
  if (!isAdmin) update = update.neq("deal_status", "paid");
  // Read back the row id: an update that matched nothing (the deal was marked
  // paid in between) is not an error to PostgREST, but it is not a success.
  const { data, error } = await update.select("id");
  if (error) {
    log.error("deal_status.update_failed", { chat_id: chatId, status, error });
    return failWith("dealStatus.errors.failed");
  }
  if (!data?.length) return failWith("dealStatus.errors.locked");

  // Push every party that isn't the actor: the other side on a party move, or
  // both sides when an admin marks the deal paid (admin is neither party).
  for (const partyId of [chat.creator_id, chat.company_id]) {
    if (partyId && partyId !== profile.id) pushDealStatus(partyId, chatId, status);
  }

  revalidatePath(`/inbox/${chatId}`);
  revalidatePath("/inbox");
  return OK;
}

export type ReplyDraftState = {
  error: string | null;
  draft: string | null;
  /**
   * Which engine produced the draft. The UI labels a template so a creator
   * knows whether they are reading something written for this thread or a
   * sensible default — presenting the two identically would be the same kind
   * of quiet overclaim §7.2 exists to prevent.
   */
  source: "ai" | "template" | null;
  /**
   * The creator-side pricing and stage behind the draft (creator only). Never
   * carries the private minimum itself, only whether one was applied.
   */
  analysis?: NegotiationAnalysis | null;
};

/**
 * The negotiation workspace's "AI copyable response generator" — drafts a
 * reply from the thread's own most recent message, for the creator to copy
 * into the composer or edit first. Nothing here is persisted; a draft the
 * creator doesn't send leaves no trace.
 */
export async function generateReply(
  _prev: ReplyDraftState,
  formData: FormData,
): Promise<ReplyDraftState> {
  const profile = await requireProfile();
  const chatId = String(formData.get("chat_id") ?? "");
  if (!chatId) return { error: await serverText("Missing conversation.", "المحادثة غير موجودة."), draft: null, source: null };

  // RLS already scopes this read to rooms the caller is a party to.
  const chat = await getDealChat(chatId);
  if (!chat) {
    return { error: await serverText("That conversation is not available.", "هذه المحادثة غير متاحة."), draft: null, source: null };
  }

  if (!chat.company_id && chat.creator_id === profile.id && unreplyableReason(chat.sender_email)) {
    return {
      error: await serverText("This sender is a no-reply or newsletter address, so replies are turned off.", "هذا المرسل عنوان لا يستقبل الردود أو نشرة بريدية، لذلك الردود غير متاحة."),
      draft: null,
      source: null,
    };
  }

  // The creator of this room gets the staged negotiation co-pilot: rate from
  // their own analytics, stage from the thread, figures fixed server-side.
  if (profile.role === "creator" && chat.creator_id === profile.id) {
    return negotiationDraft(profile, chat, formData);
  }

  // Every path below this point can still answer, so the deterministic
  // template is built up front and returned whenever the model cannot be
  // reached — a rate limit, a missing key, a timeout. A creator pressing
  // "generate" gets a usable reply in every one of those cases; the label on
  // it is what changes, not whether they get one.
  const template = buildReplyTemplate({
    creatorName: profile.full_name,
    offeredAmountUsd: chat.offered_amount,
    recommendedPriceUsd: chat.recommended_price_usd,
    sponsorshipType: chat.sponsorship_type,
    dealStatus: chat.deal_status,
  });

  // Regenerating a draft a few times per deal is normal use; a held key is not.
  const limit = await consumeRateLimit("ai_reply_draft", profile.id);
  if (!limit.allowed) return { error: null, draft: template, source: "template" };

  // The message being replied TO is the other side's most recent one — not
  // simply the last row in the thread, which is usually the caller's own
  // message once they have written anything. Drafting a reply to yourself
  // produced confident nonsense.
  const incoming = await latestIncomingMessage(chatId, profile.id);

  const result = await generateReplyDraft({
    creatorName: profile.full_name,
    latestMessage: incoming?.message_text ?? "",
    recommendedPriceUsd: chat.recommended_price_usd,
    offeredAmountUsd: chat.offered_amount,
    risk: chat.ai_evaluation,
    dealStatus: chat.deal_status ?? "new",
  });

  if (!result.ok) return { error: null, draft: template, source: "template" };
  return { error: null, draft: result.draft, source: "ai" };
}

async function negotiationDraft(
  profile: Awaited<ReturnType<typeof requireProfile>>,
  chat: NonNullable<Awaited<ReturnType<typeof getDealChat>>>,
  formData: FormData,
): Promise<ReplyDraftState> {
  // The creator's own floor, for steering only. Validated, never stored,
  // never logged, never sent to the model, never returned.
  const privateMinimumUsd = readPrivateMinimum(formData.get("private_minimum_usd"));

  const plan = await planNegotiation({
    chat,
    profile,
    messages: await listMessages(chat.id),
    privateMinimumUsd,
  });
  const fallback = { error: null, draft: plan.template, source: "template" as const, analysis: plan.analysis };

  const limit = await consumeRateLimit("ai_reply_draft", profile.id);
  if (!limit.allowed) return fallback;

  // The creator's saved voice (§47), when they have one: tone and language only.
  // Without one, the dialect learnt from their own videos (§52).
  const voice = voiceLine((await loadStyle(profile.id))?.style) ?? voiceReplyLine((await loadVoice(profile.id))?.voice);
  const result = await generateReplyDraft({
    creatorName: profile.full_name,
    voice,
    latestMessage: plan.latestSponsorText,
    recommendedPriceUsd: null,
    offeredAmountUsd: plan.analysis.sponsorOfferUsd,
    risk: chat.ai_evaluation,
    dealStatus: chat.deal_status ?? "new",
    negotiation: {
      stage: plan.analysis.stage,
      allowedFigures: plan.allowedFigures,
      deterministicDraft: plan.template,
    },
  });

  // A model draft that states a figure it was not given, or the private
  // minimum, is discarded for the deterministic one.
  if (!result.ok || !draftIsAcceptable(result.draft, { allowedFigures: plan.allowedFigures, privateMinimumUsd })) {
    if (result.ok) log.warn("reply_draft.rejected_by_guard", { chat_id: chat.id, stage: plan.analysis.stage });
    return fallback;
  }
  return { error: null, draft: result.draft, source: "ai", analysis: plan.analysis };
}

export type CompanyIntelState = {
  error: string | null;
  profile: CompanyProfile | null;
};

/**
 * Generate — and cache — the AI company profile for an external sender.
 *
 * On demand rather than at intake, deliberately. It is a paid model call per
 * deal, and most inbound offers are read once and dropped; spending it on
 * every delivery would multiply the cost of the very traffic the screener
 * exists to stop paying for. Cached on deal_chats.company_profile afterwards,
 * so reopening the room is free and a re-run is an explicit choice.
 *
 * Only ever for an external sender: a room with a company_id already has a
 * registered Green Light account behind it, and asking a language model to
 * speculate about a party the platform has itself verified would be worse
 * than useless.
 */
export async function analyzeCompany(
  _prev: CompanyIntelState,
  formData: FormData,
): Promise<CompanyIntelState> {
  const profile = await requireProfile();
  const chatId = String(formData.get("chat_id") ?? "");
  if (!chatId) return { error: await serverText("Missing conversation.", "المحادثة غير موجودة."), profile: null };

  const chat = await getDealChat(chatId);
  if (!chat) return { error: await serverText("That conversation is not available.", "هذه المحادثة غير متاحة."), profile: null };
  if (chat.company_id) {
    return { error: await serverText("This offer came from a verified company account.", "جاء هذا العرض من حساب شركة موثّق."), profile: null };
  }

  const security = normalizeSecurityCheck(chat.security_check);
  const domain = security?.domain ?? extractDomain(chat.sender_email);
  if (!domain) return { error: await serverText("This sender has no usable domain.", "لا يوجد للمرسل نطاق صالح للاستخدام."), profile: null };

  const limit = await consumeRateLimit("ai_company_intel", profile.id);
  if (!limit.allowed) return { error: limit.message, profile: null };

  // The sponsor's own words, as stored — already masked, and already on the
  // creator's screen. Nothing beyond the room reaches the model (§12).
  const incoming = await latestIncomingMessage(chatId, profile.id);

  const result = await generateCompanyProfile({
    locale: await getRequestLocale(),
    domain,
    security,
    isFreeEmail: isFreeEmailDomain(domain),
    offerText: incoming?.message_text ?? "",
  });

  if (!result.ok) return { error: result.error, profile: null };

  // service_role: company_profile is the platform's finding about the other
  // party, withheld from `authenticated` by 0021 for the same reason
  // ai_evaluation is.
  const admin = createAdminClient();
  const { error } = await admin
    .from("deal_chats")
    .update({ company_profile: result.profile })
    .eq("id", chatId);

  // A cache that could not be written is not a failure worth showing: the
  // creator has the profile either way, it just costs another call next time.
  if (error) log.warn("company_profile.cache_write_failed", { chat_id: chatId, error });

  revalidatePath(`/inbox/${chatId}`);
  return { error: null, profile: result.profile };
}

/**
 * A message arrived while the room was open: it has been seen, so the room's
 * unread light goes out. Only for a room the caller can read (RLS via
 * getDealChat), and only the caller's own notification.
 */
export async function markRoomRead(chatId: string): Promise<void> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(chatId)) return;
  const profile = await requireProfile();
  const chat = await getDealChat(chatId);
  if (!chat) return;
  await markChatRead(profile.id, chatId);
}
