/**
 * Reply tracking for "Invite to join" (owner request, 2026-12-25): the pure
 * half of /admin/replies. The server half (lib/invites/tracking.ts) reads the
 * invites from join_invites and the mail itself from Resend; everything that
 * decides something lives here so it can be unit-tested (replies.test.ts).
 *
 * How a reply is matched to an invite, strongest first:
 *  1. it answers the invite's own message: its In-Reply-To or References
 *     header names the invite's Message-ID ("in the thread");
 *  2. it comes from the invited address: the sender's address, normalized the
 *     way the invite was, has the same keyed hash as the invite row. The
 *     address itself is never stored (migration 0056), so the hash is the
 *     only way to compare. A reply is tied to the newest invite to that
 *     address sent before it.
 * A received email whose subject is "Re: <an invite's subject>" but comes
 * from another address is only a candidate: it counts once its headers show
 * it answers that invite (rule 1), never on the subject alone.
 */

import { htmlToText } from "../email/parse.ts";
import { normalizeInviteEmail } from "./rules.ts";

export type InviteRecord = {
  id: number;
  address_hash: string;
  provider_id: string | null;
  created_at: string;
};

/** One sent email as Resend's list endpoint returns it (the fields used here). */
export type SentEmail = {
  id: string;
  to: string[];
  from: string;
  subject: string;
  created_at: string;
  last_event: string | null;
  message_id: string | null;
};

/** One received email as Resend's receiving list returns it. */
export type ReceivedEmail = {
  id: string;
  from: string;
  to: string[];
  subject: string;
  created_at: string;
  message_id: string | null;
  attachments: number;
};

export type ReplyBasis = "address" | "subject";

export type ReplyCandidate = { received: ReceivedEmail; inviteId: number; basis: ReplyBasis };

/** The bare, normalized address in "Name <a@b.c>" or "a@b.c", or null. */
export function addressOf(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.slice(0, 500);
  const angle = /<([^<>\s]+)>/.exec(s);
  return normalizeInviteEmail(angle ? angle[1] : s);
}

/**
 * Milliseconds for a Resend timestamp. Resend writes both ISO 8601
 * ("2026-10-09T14:37:40.951Z") and Postgres text ("2026-04-03
 * 22:13:42.674981+00"), which Date.parse does not read.
 */
export function resendTime(value: unknown): number | null {
  if (typeof value !== "string" || !value) return null;
  const direct = Date.parse(value);
  if (Number.isFinite(direct)) return direct;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(\.\d+)?([+-]\d{2})(?::?(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  const frac = m[3] ? m[3].slice(0, 4) : "";
  const t = Date.parse(`${m[1]}T${m[2]}${frac}${m[4]}:${m[5] ?? "00"}`);
  return Number.isFinite(t) ? t : null;
}

/** ISO string for a Resend timestamp, or the input when it cannot be read. */
export function resendIso(value: string): string {
  const t = resendTime(value);
  return t === null ? value : new Date(t).toISOString();
}

const REPLY_PREFIX = /^\s*(?:(?:re|aw|sv|antw|fwd?|tr|رد|إعادة توجيه)\s*(?:\[\d+\])?\s*[:：]\s*)+/i;

/** A subject without its "Re:"/"رد:" prefixes, whitespace folded, lowercased. */
export function baseSubject(subject: string): string {
  return subject.slice(0, 500).replace(REPLY_PREFIX, "").replace(/\s+/g, " ").trim().toLowerCase();
}

/** True when the subject starts with a reply prefix. */
export function isReplySubject(subject: string): boolean {
  return REPLY_PREFIX.test(subject.slice(0, 500));
}

/** Message-IDs named by a header (angle brackets kept, lowercased). */
export function messageIds(header: string | undefined | null): string[] {
  if (!header) return [];
  return (header.slice(0, 20_000).match(/<[^<>\s]+>/g) ?? []).map((id) => id.toLowerCase());
}

function bracketed(id: string): string {
  const t = id.trim().toLowerCase();
  return t.startsWith("<") ? t : `<${t}>`;
}

/** True when the reply's headers say it answers the message with this Message-ID. */
export function answersMessage(headers: Record<string, string>, messageId: string | null): boolean {
  if (!messageId) return false;
  const want = bracketed(messageId);
  return [...messageIds(headers["in-reply-to"]), ...messageIds(headers["references"])].includes(want);
}

/**
 * Ties received emails to invites. `hashOf` is the same keyed hash the
 * invite was stored under (lib/invites/tokens.ts). `subjects` maps an invite
 * id to the subject it was sent with, when Resend still has it.
 */
export function matchReplies(input: {
  invites: readonly InviteRecord[];
  received: readonly ReceivedEmail[];
  hashOf: (address: string) => string;
  subjects?: ReadonlyMap<number, string>;
}): ReplyCandidate[] {
  const byHash = new Map<string, InviteRecord[]>();
  for (const inv of input.invites) {
    const list = byHash.get(inv.address_hash) ?? [];
    list.push(inv);
    byHash.set(inv.address_hash, list);
  }
  const sentAt = (inv: InviteRecord) => resendTime(inv.created_at) ?? 0;
  const newestBefore = (list: readonly InviteRecord[], at: number) =>
    list.filter((inv) => sentAt(inv) <= at).sort((a, b) => sentAt(b) - sentAt(a))[0];

  const bySubject = new Map<string, InviteRecord[]>();
  for (const inv of input.invites) {
    const s = input.subjects?.get(inv.id);
    if (!s) continue;
    const key = baseSubject(s);
    if (!key) continue;
    const list = bySubject.get(key) ?? [];
    list.push(inv);
    bySubject.set(key, list);
  }

  const out: ReplyCandidate[] = [];
  for (const r of input.received) {
    const at = resendTime(r.created_at);
    if (at === null) continue;
    const address = addressOf(r.from);
    if (address) {
      const same = byHash.get(input.hashOf(address));
      const inv = same ? newestBefore(same, at) : undefined;
      if (inv) {
        out.push({ received: r, inviteId: inv.id, basis: "address" });
        continue;
      }
    }
    if (isReplySubject(r.subject)) {
      const same = bySubject.get(baseSubject(r.subject));
      const inv = same ? newestBefore(same, at) : undefined;
      if (inv) out.push({ received: r, inviteId: inv.id, basis: "subject" });
    }
  }
  return out;
}

/** Resend's delivery events, as a tone for the badge. Unknown events are neutral. */
export const DELIVERY_EVENTS = [
  "queued",
  "scheduled",
  "sent",
  "delivered",
  "delivery_delayed",
  "opened",
  "clicked",
  "bounced",
  "complained",
  "failed",
  "canceled",
  "suppressed",
] as const;
export type DeliveryEvent = (typeof DELIVERY_EVENTS)[number];
export type Tone = "good" | "warn" | "bad" | "neutral";

export function deliveryEvent(value: unknown): DeliveryEvent | null {
  return typeof value === "string" && (DELIVERY_EVENTS as readonly string[]).includes(value) ? (value as DeliveryEvent) : null;
}

export function deliveryTone(event: DeliveryEvent | null): Tone {
  switch (event) {
    case "delivered":
    case "opened":
    case "clicked":
      return "good";
    case "delivery_delayed":
    case "queued":
    case "scheduled":
      return "warn";
    case "bounced":
    case "complained":
    case "failed":
    case "suppressed":
      return "bad";
    default:
      return "neutral";
  }
}

/** True for an out-of-office or other automatic answer. */
export function isAutoReply(headers: Record<string, string>, subject: string): boolean {
  const auto = (headers["auto-submitted"] ?? "").trim().toLowerCase();
  if (auto && auto !== "no") return true;
  if (headers["x-autoreply"] || headers["x-autorespond"] || headers["x-autoresponse"]) return true;
  if (/^\s*auto_reply\s*$/i.test(headers["precedence"] ?? "")) return true;
  return /^\s*(automatic reply|auto(?:-|\s)?reply|out of (the )?office|رد تلقائي)(?![a-z])/i.test(subject.slice(0, 300));
}

/** Longest reply text kept for display. */
export const MAX_REPLY_TEXT = 20_000;

const QUOTE_MARKERS = [
  /^[ \t\u200e\u200f\u202a-\u202e]*On .+ wrote:[ \t\r]*$/m,
  /^[ \t]*-{2,}[ \t]*(?:Original Message|الرسالة الأصلية)[ \t]*-{2,}[ \t\r]*$/im,
  /^[ \t]*_{5,}[ \t\r]*$/m,
  /^[ \t]*(?:From|من):[ \t].+$/m,
];

const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

/**
 * Where Gmail's Arabic quote line starts ("في الخميس، … كتب …:" or "… تمت
 * كتابة ما يلي بواسطة …:"), or null. Checked line by line, not with one
 * multiline regex, so a long sender-written line cannot make it slow.
 */
function arabicQuoteLine(text: string): number | null {
  let at = 0;
  for (const line of text.split("\n")) {
    const l = line.slice(0, 1000).replace(BIDI, "").trim();
    if (/^(?:في|فى) /.test(l) && /(?:كتب|كتابة)/.test(l) && /[:：]$/.test(l)) return at;
    at += line.length + 1;
  }
  return null;
}

/**
 * The reply's own words and the quoted history under them. Plain text in,
 * plain text out: the page shows both as text, so nothing in a reply can run,
 * load or link anywhere.
 */
export function replyText(content: { text?: unknown; html?: unknown }): { fresh: string; quoted: string } {
  let text = typeof content.text === "string" ? content.text : "";
  if (!text.trim() && typeof content.html === "string") text = htmlToText(content.html.slice(0, 300_000));
  text = text.replace(/\r\n?/g, "\n").slice(0, MAX_REPLY_TEXT);

  let cut = text.length;
  for (const marker of QUOTE_MARKERS) {
    const m = marker.exec(text);
    if (m && m.index < cut) cut = m.index;
  }
  const arabic = arabicQuoteLine(text);
  if (arabic !== null && arabic < cut) cut = arabic;
  // "> " lines (and blank lines) at the end of the fresh part are quoted too.
  const lines = text.slice(0, cut).split("\n");
  while (lines.length && /^[ \t]*(?:>.*)?$/.test(lines[lines.length - 1])) lines.pop();
  const head = lines.join("\n");
  const fresh = head.trim();
  if (!fresh) return { fresh: text.trim(), quoted: "" };
  return { fresh, quoted: text.slice(head.length).trim() };
}

/** Longest invite HTML shown. Our own template is a few kilobytes. */
export const MAX_INVITE_HTML = 300_000;

/**
 * The invite's HTML, ready for a sandboxed iframe's srcdoc. The iframe already
 * runs no scripts (sandbox=""); this also drops script-like elements, inline
 * handlers and the links' targets (so a click in the preview goes nowhere and
 * the "stop invitations" link is never pressed by accident), and adds a
 * Content-Security-Policy that loads nothing but images and inline styles.
 */
export function safeInviteHtml(html: string): string {
  const body = html
    .slice(0, MAX_INVITE_HTML)
    .replace(/<\s*(script|iframe|object|embed|frame|frameset|applet|form|base|meta|link)\b[^>]*>/gi, "")
    .replace(/<\s*\/\s*(script|iframe|object|embed|frame|frameset|applet|form)\s*>/gi, "")
    .replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(href|action|formaction|xlink:href)\s*=/gi, " data-removed-$1=")
    .replace(/javascript:/gi, "");
  const csp =
    "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; font-src https: data:";
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="no-referrer">${body}`;
}
