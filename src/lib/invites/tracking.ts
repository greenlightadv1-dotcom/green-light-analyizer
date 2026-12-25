import "server-only";

import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeHeaders } from "@/lib/email/parse";
import {
  addressOf,
  answersMessage,
  deliveryEvent,
  isAutoReply,
  matchReplies,
  replyText,
  resendIso,
  resendTime,
  safeInviteHtml,
  type DeliveryEvent,
  type InviteRecord,
  type ReceivedEmail,
  type SentEmail,
} from "./replies";
import { createResendReader, type ResendReader } from "./resend-read";
import { inviteAddressHash } from "./tokens";

/**
 * /admin/replies, the server half (pure rules in replies.ts). Admin callers
 * only: the page and the action call requireRole("admin") before this runs,
 * and everything here reads with the service role.
 *
 * Nothing new is stored. The invite rows come from join_invites (0056); the
 * mail itself (who it went to, how it looked, whether it arrived, and any
 * answer) is read from Resend each time the page opens. Resend keeps email
 * for 30 days, so an older invite shows its row without its content.
 */

export const MAX_INVITES = 100;
const MAX_SENT_PAGES = 10;
const MAX_RECEIVED_PAGES = 5;
const MAX_REPLY_BODIES = 20;
/** The page's own time budget for Resend, under the route's maxDuration. */
const BUDGET_MS = 40_000;

export type TrackedReply = {
  id: string;
  from: string;
  receivedAt: string;
  subject: string;
  fresh: string | null;
  quoted: string | null;
  automatic: boolean;
  inThread: boolean;
  attachments: number;
  /** True when Resend had the content when the page opened. */
  loaded: boolean;
};

export type TrackedInvite = {
  id: number;
  kind: "creator" | "company";
  language: "ar" | "en";
  sentAt: string;
  senderName: string | null;
  /** From Resend while it still has the email (30 days). */
  recipient: string | null;
  subject: string | null;
  from: string | null;
  event: DeliveryEvent | null;
  rawEvent: string | null;
  keptByResend: boolean;
  optedOutAt: string | null;
  replies: TrackedReply[];
};

export type InviteTracking =
  | { state: "db_missing" }
  | {
      state: "ok";
      invites: TrackedInvite[];
      optOutsTotal: number;
      /** Why Resend could not be read, when it could not. */
      resendProblem: "no_key" | "failed" | null;
      repliesPartial: boolean;
      truncated: boolean;
    };

function reader(): ResendReader | null {
  const apiKey = process.env.RESEND_API_KEY;
  return apiKey ? createResendReader({ apiKey, deadlineAt: Date.now() + BUDGET_MS }) : null;
}

/** Walks the sent list until every wanted id is found, or the list is older than the oldest invite. */
async function findSent(r: ResendReader, wanted: Set<string>, oldest: number): Promise<{ found: Map<string, SentEmail>; failed: boolean }> {
  const found = new Map<string, SentEmail>();
  let after: string | undefined;
  for (let page = 0; page < MAX_SENT_PAGES && found.size < wanted.size; page++) {
    const res = await r.listSent(after);
    if (!res.ok) {
      log.warn("invites.tracking.sent_list_failed", { reason: res.reason, status: res.status });
      return { found, failed: page === 0 };
    }
    for (const e of res.value.items) if (wanted.has(e.id)) found.set(e.id, e);
    const tail = res.value.items[res.value.items.length - 1];
    const tailAt = tail ? resendTime(tail.created_at) : null;
    if (!res.value.hasMore || !tail || (tailAt !== null && tailAt < oldest - 86_400_000)) break;
    after = tail.id;
  }
  return { found, failed: false };
}

async function listReceived(r: ResendReader, oldest: number): Promise<{ items: ReceivedEmail[]; partial: boolean; failed: boolean }> {
  const startDate = new Date(Math.max(oldest, Date.now() - 30 * 86_400_000)).toISOString().slice(0, 10);
  const items: ReceivedEmail[] = [];
  let after: string | undefined;
  for (let page = 0; page < MAX_RECEIVED_PAGES; page++) {
    const res = await r.listReceived(startDate, after);
    if (!res.ok) {
      log.warn("invites.tracking.received_list_failed", { reason: res.reason, status: res.status });
      return { items, partial: page > 0, failed: page === 0 };
    }
    items.push(...res.value.items);
    const tail = res.value.items[res.value.items.length - 1];
    if (!res.value.hasMore || !tail) return { items, partial: false, failed: false };
    after = tail.id;
  }
  return { items, partial: true, failed: false };
}

export async function loadInviteTracking(): Promise<InviteTracking> {
  const admin = createAdminClient();
  const { data: rows, error } = await admin
    .from("join_invites")
    .select("id, sender_id, kind, language, address_hash, provider_id, created_at")
    .order("created_at", { ascending: false })
    .limit(MAX_INVITES + 1);
  if (error) {
    log.warn("invites.tracking.unavailable", { error });
    return { state: "db_missing" };
  }
  const truncated = (rows?.length ?? 0) > MAX_INVITES;
  const invites = (rows ?? []).slice(0, MAX_INVITES) as Array<InviteRecord & { sender_id: string | null; kind: "creator" | "company"; language: "ar" | "en" }>;

  const senderIds = [...new Set(invites.map((i) => i.sender_id).filter((x): x is string => !!x))];
  const names = new Map<string, string | null>();
  if (senderIds.length) {
    const { data } = await admin.from("profiles").select("id, full_name").in("id", senderIds);
    for (const p of data ?? []) names.set(p.id as string, (p.full_name as string | null) ?? null);
  }

  const hashes = [...new Set(invites.map((i) => i.address_hash))];
  const optOuts = new Map<string, string>();
  if (hashes.length) {
    const { data } = await admin.from("invite_opt_outs").select("address_hash, created_at").in("address_hash", hashes);
    for (const o of data ?? []) optOuts.set(o.address_hash as string, o.created_at as string);
  }
  const { count: optOutsTotal } = await admin.from("invite_opt_outs").select("address_hash", { count: "exact", head: true });

  const base = (inv: (typeof invites)[number]): TrackedInvite => ({
    id: inv.id,
    kind: inv.kind,
    language: inv.language,
    sentAt: inv.created_at,
    senderName: inv.sender_id ? (names.get(inv.sender_id) ?? null) : null,
    recipient: null,
    subject: null,
    from: null,
    event: null,
    rawEvent: null,
    keptByResend: false,
    optedOutAt: optOuts.get(inv.address_hash) ?? null,
    replies: [],
  });
  const tracked = invites.map(base);
  const result = (resendProblem: "no_key" | "failed" | null, repliesPartial = false): InviteTracking => ({
    state: "ok",
    invites: tracked,
    optOutsTotal: optOutsTotal ?? 0,
    resendProblem,
    repliesPartial,
    truncated,
  });

  if (!invites.length) return result(null);
  const r = reader();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!r || !key) return result("no_key");

  const oldest = Math.min(...invites.map((i) => resendTime(i.created_at) ?? Date.now()));
  const wanted = new Set(invites.map((i) => i.provider_id).filter((x): x is string => !!x));
  const sent = await findSent(r, wanted, oldest);
  if (sent.failed) return result("failed");

  const subjects = new Map<number, string>();
  const messageIdOf = new Map<number, string | null>();
  for (const [i, inv] of invites.entries()) {
    const e = inv.provider_id ? sent.found.get(inv.provider_id) : undefined;
    if (!e) continue;
    const t = tracked[i];
    t.keptByResend = true;
    t.recipient = addressOf(e.to[0]) ?? e.to[0] ?? null;
    t.subject = e.subject || null;
    t.from = e.from || null;
    t.rawEvent = e.last_event;
    t.event = deliveryEvent(e.last_event);
    if (e.subject) subjects.set(inv.id, e.subject);
    messageIdOf.set(inv.id, e.message_id);
  }

  const received = await listReceived(r, oldest);
  if (received.failed) return result(null, true);

  const candidates = matchReplies({
    invites,
    received: received.items,
    hashOf: (address) => inviteAddressHash(address, key),
    subjects,
  }).sort((a, b) => (resendTime(b.received.created_at) ?? 0) - (resendTime(a.received.created_at) ?? 0));

  const byId = new Map(tracked.map((t) => [t.id, t]));
  let bodies = 0;
  let partial = received.partial;
  for (const c of candidates) {
    const reply: TrackedReply = {
      id: c.received.id,
      from: c.received.from,
      receivedAt: resendIso(c.received.created_at),
      subject: c.received.subject,
      fresh: null,
      quoted: null,
      automatic: false,
      inThread: false,
      attachments: c.received.attachments,
      loaded: false,
    };
    if (bodies < MAX_REPLY_BODIES) {
      bodies++;
      const full = await r.getReceived(c.received.id);
      if (full.ok) {
        const headers = normalizeHeaders(full.value.headers);
        reply.inThread = answersMessage(headers, messageIdOf.get(c.inviteId) ?? null);
        reply.automatic = isAutoReply(headers, c.received.subject);
        const text = replyText({ text: full.value.text, html: full.value.html });
        reply.fresh = text.fresh;
        reply.quoted = text.quoted;
        reply.loaded = true;
      } else {
        partial = true;
      }
    } else {
      partial = true;
    }
    // Another address counts only when its headers show it answers this invite.
    if (c.basis === "subject" && !reply.inThread) continue;
    byId.get(c.inviteId)?.replies.push(reply);
  }
  return result(null, partial);
}

export type InvitePreview = { ok: true; html: string | null; text: string | null } | { ok: false; code: "not_found" | "gone" | "unavailable" };

/** The invite exactly as Resend sent it, made safe for a sandboxed iframe. */
export async function loadInvitePreview(inviteId: number): Promise<InvitePreview> {
  if (!Number.isSafeInteger(inviteId) || inviteId <= 0) return { ok: false, code: "not_found" };
  const { data, error } = await createAdminClient().from("join_invites").select("provider_id").eq("id", inviteId).maybeSingle();
  if (error) return { ok: false, code: "unavailable" };
  if (!data?.provider_id) return { ok: false, code: "not_found" };
  const r = reader();
  if (!r) return { ok: false, code: "unavailable" };
  const got = await r.getSent(data.provider_id as string);
  if (!got.ok) return { ok: false, code: got.status === 404 ? "gone" : "unavailable" };
  return {
    ok: true,
    html: got.value.html ? safeInviteHtml(got.value.html) : null,
    text: got.value.html ? null : got.value.text,
  };
}
