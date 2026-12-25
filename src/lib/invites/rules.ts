/**
 * "Invite to join" (owner request, 2026-12-22): the pure rules, tested in
 * rules.test.ts. The server half is server.ts, the action is actions.ts.
 *
 * A signed-in member invites one creator or one company at a time, by an
 * email address or a phone number they type themselves. Email goes from the
 * platform's own address (fromAddress()), so the rules here are mostly about
 * keeping that address out of spam folders and out of a phisher's hands:
 *   - the member's own words may not carry a link or an email address
 *     (the join button is added by the platform, pointing at our own domain);
 *   - one invite per address every 30 days, whoever sends it;
 *   - every email carries a "stop these invitations" link, and an address that
 *     pressed it is never emailed an invite again.
 * WhatsApp only opens wa.me on the member's own phone with the text filled in.
 *
 * No node: imports here: the dialog uses these rules in the browser. The keyed
 * hashes and stop tokens live in tokens.ts.
 */

export type InviteKind = "creator" | "company";
export type InviteLanguage = "ar" | "en";

export const INVITE_KINDS: readonly InviteKind[] = ["creator", "company"];
export const INVITE_LANGUAGES: readonly InviteLanguage[] = ["ar", "en"];

export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 1000;
export const NAME_MAX = 80;
/** Same address, any sender: one email invite in this many days. */
export const REINVITE_DAYS = 30;

export function isInviteKind(v: unknown): v is InviteKind {
  return v === "creator" || v === "company";
}

export function isInviteLanguage(v: unknown): v is InviteLanguage {
  return v === "ar" || v === "en";
}

const EMAIL_REGEX = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,24}$/i;

/** Lowercased and trimmed, or null when it is not one plausible address. */
export function normalizeInviteEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_REGEX.test(email)) return null;
  return email;
}

/**
 * Digits for wa.me (country code first, no +), "" for "let me pick the
 * contact in WhatsApp", or null when it cannot be a phone number.
 * An Egyptian mobile typed the local way (01xxxxxxxxx) gets the 20 prefix,
 * since that is how most members here will type it.
 */
export function normalizeWhatsAppPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (raw === "") return "";
  if (!/^[+\d][\d\s().-]*$/.test(raw)) return null;
  let digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) {
    // already international
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (/^01[0125]\d{8}$/.test(digits)) {
    digits = `20${digits.slice(1)}`;
  }
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  return digits;
}

/** True when the text holds a link, a web address or an email address. */
export function containsLink(text: string): boolean {
  return (
    /https?:\/\//i.test(text) ||
    /\bwww\./i.test(text) ||
    /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text) ||
    /\b[a-z0-9-]+\.(?:[a-z]{2,24})(?=$|[\s/?#:)\].,!'"؟،])/i.test(text)
  );
}

/** The inviter's name as it may appear in an email: one line, no link, capped. */
export function cleanInviterName(value: string | null | undefined): string {
  const name = (value ?? "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  if (!name || containsLink(name)) return "";
  return name;
}

export type MessageCheck =
  | { ok: true; message: string }
  | { ok: false; reason: "too_short" | "too_long" | "has_link" };

/** The member's edited text: trimmed, at most two blank lines in a row. */
export function checkInviteMessage(value: unknown): MessageCheck {
  const text = typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : "";
  if (text.length < MESSAGE_MIN) return { ok: false, reason: "too_short" };
  if (text.length > MESSAGE_MAX) return { ok: false, reason: "too_long" };
  if (containsLink(text)) return { ok: false, reason: "has_link" };
  return { ok: true, message: text };
}

/** Where an invite leads: the application for that kind of account. */
export function joinUrl(base: string, kind: InviteKind): string {
  return `${base.replace(/\/$/, "")}/get-started/${kind}`;
}

const TEMPLATES: Record<InviteLanguage, Record<InviteKind, (name: string) => string>> = {
  ar: {
    creator: (name) =>
      `أهلاً،\n\n${name ? `أنا ${name} على Green Light، ` : "Green Light "}منصة بتساعد صناع المحتوى ياخدوا سعر عادل في كل صفقة رعاية: بتحلل العرض، وبتقترح السعر المناسب، وبتنبهك من العروض الضارة.\n\nحابب أدعوك تنضم. تقدر تقدّم على حسابك من اللينك اللي تحت.`,
    company: (name) =>
      `أهلاً،\n\n${name ? `أنا ${name} على Green Light، ` : "Green Light "}منصة بتوصّل الشركات بصناع محتوى أرقامهم جاية من حساباتهم المربوطة مباشرة، والتفاوض والدفع كله بيتم جوه المنصة بأمان.\n\nحابب أدعوكم تنضموا. تقدروا تقدّموا على حساب لشركتكم من اللينك اللي تحت.`,
  },
  en: {
    creator: (name) =>
      `Hi,\n\n${name ? `I'm ${name} on Green Light, a platform` : "Green Light is a platform"} that helps creators get a fair price for every sponsorship: it analyses each offer, suggests the right price and warns you about harmful deals.\n\nI'd like to invite you to join. You can apply for your account with the link below.`,
    company: (name) =>
      `Hi,\n\n${name ? `I'm ${name} on Green Light, a platform` : "Green Light is a platform"} that connects brands with creators whose numbers come straight from their connected accounts, and the negotiation and payment stay safely inside the platform.\n\nI'd like to invite your team to join. You can apply for a company account with the link below.`,
  },
};

/** The ready message, before the member edits it. */
export function defaultInviteMessage(kind: InviteKind, language: InviteLanguage, inviterName: string): string {
  return TEMPLATES[language][kind](cleanInviterName(inviterName));
}

export function inviteSubject(kind: InviteKind, language: InviteLanguage, inviterName: string): string {
  const name = cleanInviterName(inviterName);
  if (language === "ar") {
    if (kind === "company") return name ? `${name} بيدعو شركتكم للانضمام إلى Green Light` : "دعوة لشركتكم للانضمام إلى Green Light";
    return name ? `${name} بيدعوك للانضمام إلى Green Light` : "دعوة للانضمام إلى Green Light";
  }
  if (kind === "company") return name ? `${name} invited your team to Green Light` : "An invitation for your team to join Green Light";
  return name ? `${name} invited you to Green Light` : "An invitation to join Green Light";
}

/** The WhatsApp text: the message, then the join link on its own line. */
export function whatsappText(message: string, link: string): string {
  return `${message.trim()}\n\n${link}`;
}

export function whatsappUrl(phoneDigits: string, text: string): string {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`;
}

export function stopUrl(base: string, token: string): string {
  return `${base.replace(/\/$/, "")}/invite/stop?t=${encodeURIComponent(token)}`;
}

/**
 * The From display name: "<member> via Green Light", so the email reads as a
 * note from a person. Characters that would break or spoof a header are
 * dropped; without a usable name it is plain "Green Light".
 */
export function inviteFromName(inviterName: string | null | undefined): string {
  const name = cleanInviterName(inviterName).replace(/["<>\\,;:@()\[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  return name ? `${name} via Green Light` : "Green Light";
}
