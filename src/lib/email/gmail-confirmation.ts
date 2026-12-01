/**
 * Gmail forwarding confirmation — CLAUDE.md §5 step 2 (Stage 0, D4).
 *
 * When a creator adds their alias as a forwarding address, Gmail mails the
 * alias a confirmation from `forwarding-noreply@google.com` whose subject
 * begins `(#<code>) …` in every interface language. Before this, the screener
 * accepted it (the no-reply rule is anchored, so `forwarding-noreply` did not
 * match) and it opened a "sponsorship" deal room, spent an evaluation and
 * fired a WhatsApp alert — while the setup guide told the creator it was
 * accepted automatically, which nothing did.
 *
 * Now the intake recognises it, creates no room, runs no evaluation and sends
 * no alert, and the Deal Inbox's held panel shows the creator the code to type
 * into Gmail's Forwarding settings. The confirmation link is **never** visited
 * by the server: the sender address is not proof of origin, and clicking would
 * let anyone who can mail an alias attach a forwarding rule to it. Only the
 * digits are ever shown, so a forged "confirmation" can put nothing but a
 * number on the creator's screen — and a wrong number simply fails in Gmail.
 *
 * Pure — unit-tested in gmail-confirmation.test.ts.
 */

export const GMAIL_FORWARDING_SENDER = "forwarding-noreply@google.com";

/** Stored in inbound_emails.detail; held.ts allowlists on it. */
export const GMAIL_CONFIRMATION_DETAIL = "gmail forwarding confirmation";

const SUBJECT_CODE = /^\s*\(#(\d{6,12})\)/;

/**
 * Since late 2026 Gmail's confirmation carries a link and no code: the subject
 * is "(Gmail Forwarding Confirmation - Receive Mail from …" with no `(#code)`.
 * Only the path of the link is kept, and the host is fixed in code, so what a
 * creator is ever offered is a page on mail-settings.google.com — never a URL
 * taken from the email. The server still never visits it.
 */
export const GMAIL_CONFIRMATION_HOST = "https://mail-settings.google.com";
const LINK_PATH = /^\/mail\/vf-[A-Za-z0-9%_.~-]{20,600}$/;
const LINK_IN_TEXT = /https:\/\/mail-settings\.google\.com(\/mail\/vf-[A-Za-z0-9%_.~-]{20,600})/;
const REQUESTER = /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}) has requested to automatically forward/i;

/** The `/mail/vf-…` path of the confirmation link in a body, or null. */
export function confirmationLinkPathFromText(text: string | null | undefined): string | null {
  return text?.match(LINK_IN_TEXT)?.[1] ?? null;
}

/** The Gmail address asking to forward to the alias, when the body names it. */
export function confirmationRequesterFromText(text: string | null | undefined): string | null {
  return text?.match(REQUESTER)?.[1] ?? null;
}

/** `detail` for a recognised confirmation: the marker, then the link path and requester. */
export function encodeConfirmationDetail(path: string | null, requester: string | null): string {
  if (!path || !LINK_PATH.test(path)) return GMAIL_CONFIRMATION_DETAIL;
  return `${GMAIL_CONFIRMATION_DETAIL}|${path}|${requester ?? ""}`;
}

export function isConfirmationDetail(detail: string | null | undefined): boolean {
  return detail === GMAIL_CONFIRMATION_DETAIL || !!detail?.startsWith(`${GMAIL_CONFIRMATION_DETAIL}|`);
}

/** Re-validated on the way out: a stored value that is not exactly a Gmail link path yields no link. */
export function decodeConfirmationDetail(detail: string | null | undefined): { link: string | null; requester: string | null } {
  if (!detail || !detail.startsWith(`${GMAIL_CONFIRMATION_DETAIL}|`)) return { link: null, requester: null };
  const [, path, requester] = detail.split("|");
  const okRequester = requester && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(requester) ? requester : null;
  return { link: path && LINK_PATH.test(path) ? `${GMAIL_CONFIRMATION_HOST}${path}` : null, requester: okRequester };
}

/** The confirmation code from a Gmail forwarding-confirmation subject, or null. */
export function confirmationCodeFromSubject(subject: string | null | undefined): string | null {
  return subject?.match(SUBJECT_CODE)?.[1] ?? null;
}

/**
 * True when the delivery is Gmail's forwarding confirmation: the exact Google
 * sender, the `(#code)` subject, and — when the receiving server reported
 * one — no DKIM or DMARC failure. Confirmations come straight from Google to
 * the alias (they are not themselves forwarded), so unlike the rest of the
 * intake an authentication failure here does mean "not from Google".
 */
export function isGmailForwardingConfirmation(input: {
  from: string | null;
  subject: string | null | undefined;
  /** The plain-text body; its Gmail link also identifies the newer, code-less format. */
  text?: string | null;
  headers?: Record<string, string>;
  /** Resend's received-email `authentication` object ({ spf, dkim, dmarc }), as fetched. */
  authentication?: unknown;
}): boolean {
  if ((input.from ?? "").trim().toLowerCase() !== GMAIL_FORWARDING_SENDER) return false;
  if (!confirmationCodeFromSubject(input.subject) && !confirmationLinkPathFromText(input.text)) return false;

  const auth = input.headers?.["authentication-results"] ?? "";
  if (/\b(dkim|dmarc)=(fail|softfail|permerror)\b/i.test(auth)) return false;

  if (input.authentication && typeof input.authentication === "object") {
    const verdicts = input.authentication as Record<string, unknown>;
    for (const mechanism of ["dkim", "dmarc"]) {
      const v = verdicts[mechanism];
      if (typeof v === "string" && /^(fail|softfail|permerror)$/i.test(v.trim())) return false;
    }
  }
  return true;
}
