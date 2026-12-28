/**
 * Email threading for the §6 relay — owner-requested 2026-12-28.
 *
 * A company emails the creator's own inbox, the creator's Gmail rule forwards
 * it to their alias, and the creator answers inside Green Light. The answer
 * still goes out from the platform's address (brand identity, §6), but it must
 * land in the conversation the company started — in the company's inbox and
 * in the creator's BCC copy — instead of opening a new one.
 *
 * Mail clients group a reply with its original by two things:
 *   - In-Reply-To / References carrying the original's RFC Message-ID
 *     (Gmail, Apple Mail, Thunderbird; Gmail also needs the subject to match);
 *   - the subject with its "Re:" prefix removed (Outlook's conversation view).
 * Before this, the relay sent neither: its subject was its own
 * "Re: your sponsorship enquiry [xxxxxxxx]" and it carried no reference.
 *
 * Pure — unit-tested in threading.test.ts. Every value here can come from a
 * stranger's email, so each one is cleaned before it becomes a header.
 */

/** RFC 5322 recommends no line over 998 chars; one id never needs near that. */
const MAX_ID_LENGTH = 250;
/** Clients cope with long chains, but there is no need to grow without end. */
const MAX_REFERENCES = 20;
const MAX_SUBJECT_LENGTH = 250;
const MAX_NAME_LENGTH = 60;

/** One `<local@domain>` message id, or null when the value is not one. */
export function cleanMessageId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.match(/<([^<>\s]+@[^<>\s]+)>/) ?? value.trim().match(/^([^<>\s]+@[^<>\s]+)$/);
  if (!match) return null;
  const id = `<${match[1]}>`;
  if (id.length > MAX_ID_LENGTH) return null;
  // Nothing that could end a header line or open a new one.
  if (/[\r\n\0]/.test(id)) return null;
  return id;
}

/** Every message id in a References / In-Reply-To value, in order, deduplicated. */
export function parseMessageIds(value: unknown): string[] {
  if (typeof value !== "string") return [];
  const out: string[] = [];
  for (const raw of value.match(/<[^<>\s]+@[^<>\s]+>/g) ?? []) {
    const id = cleanMessageId(raw);
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

/**
 * The thread anchor of one inbound email: its own Message-ID, and the chain
 * of ids before it. `fallbackMessageId` is the webhook's `message_id`, used
 * when the fetched headers lack one.
 */
export function threadAnchorFromHeaders(
  headers: Record<string, string> | null | undefined,
  fallbackMessageId?: string | null,
): { messageId: string | null; references: string | null } {
  const h = headers ?? {};
  const messageId = cleanMessageId(h["message-id"]) ?? cleanMessageId(fallbackMessageId);
  const chain = parseMessageIds(h["references"]);
  for (const id of parseMessageIds(h["in-reply-to"])) if (!chain.includes(id)) chain.push(id);
  const before = chain.filter((id) => id !== messageId);
  return { messageId, references: before.length ? capChain(before).join(" ") : null };
}

/**
 * Keeps the first id (the conversation's root) and the most recent ones, as
 * RFC 5322 §3.6.4 suggests when a chain has to be shortened.
 */
function capChain(ids: string[]): string[] {
  if (ids.length <= MAX_REFERENCES) return ids;
  return [ids[0], ...ids.slice(ids.length - (MAX_REFERENCES - 1))];
}

/**
 * Headers that put a reply in the same conversation as `messageId`.
 * Empty when there is nothing to reply to.
 */
export function replyHeaders(
  messageId: string | null | undefined,
  previousReferences?: string | null,
): Record<string, string> {
  const id = cleanMessageId(messageId);
  if (!id) return {};
  const chain = parseMessageIds(previousReferences ?? "").filter((x) => x !== id);
  chain.push(id);
  return { "In-Reply-To": id, References: capChain(chain).join(" ") };
}

/** Reply / forward markers a subject may already carry, in several languages. */
const PREFIX = /^\s*(?:re|fw|fwd|aw|wg|sv|vs|tr|rv|enc|رد|إعادة توجيه|توجيه)\s*(?:\[\d+\])?\s*[:：]\s*/i;

/** The subject with any number of leading "Re:" / "Fwd:" removed. */
export function stripSubjectPrefixes(subject: string): string {
  let s = subject.replace(/[\r\n\t]+/g, " ").trim();
  for (let i = 0; i < 10 && PREFIX.test(s); i++) s = s.replace(PREFIX, "").trim();
  return s;
}

/**
 * "Re: <the company's subject>", or `fallback` when the original subject is
 * unknown or empty.
 */
export function replySubject(original: string | null | undefined, fallback: string): string {
  const base = typeof original === "string" ? stripSubjectPrefixes(original) : "";
  if (!base) return fallback;
  return `Re: ${base}`.slice(0, MAX_SUBJECT_LENGTH);
}

/**
 * From header for a relayed reply: `"<creator> via Green Light" <platform address>`.
 *
 * The address is always the platform's (§6); only the display name changes,
 * so the company sees who answered. The creator's name is user input, so it
 * loses quotes, angle brackets, backslashes, line breaks and "@" — the last so
 * a name like "billing@bank.com" cannot pass for another sender's address.
 */
export function relayFromAddress(platformFrom: string, creatorName: string | null | undefined): string {
  const address = platformFrom.match(/<([^<>\s]+@[^<>\s]+)>/)?.[1] ?? platformFrom.trim();
  const name = (creatorName ?? "")
    .replace(/[\r\n\t"\\<>@]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME_LENGTH)
    .trim();
  if (!name) return platformFrom;
  return `"${name} via Green Light" <${address}>`;
}
