import { normalizeSecurityCheck } from "./intel-shape.ts";

/**
 * Is this deal harmful? The checks already run at intake (the sponsor verdict
 * in sponsor-verdict.ts, Safe Browsing, the Co-Pilot's rating); this only
 * reads them and turns them into one plain warning for the creator.
 *
 *   harmful  a hard signal fired: a look-alike or wrong-place brand domain, a
 *            password-protected download, a request to log in or verify the
 *            channel elsewhere, an upfront fee, an overpaid-cheque refund, money by gift card / crypto /
 *            transfer service, a scam template, a thread that
 *            changed domain, or a fraud/phishing list hit. Advice: don't deal.
 *   caution  no hard signal, but the Co-Pilot rated the deal red. Advice: be
 *            careful and verify before going further.
 *
 * Pure: no I/O, so the deal room, the inbox and tests all read it the same way.
 */

export type HarmLevel = "harmful" | "caution";

/** Reasons the creator can be told about, each with its own translated line. */
export const HARM_REASONS = [
  "lookalike_domain",
  "brand_from_foreign_free_mail",
  "sender_domain_changed",
  "protected_download",
  "account_access_request",
  "upfront_fee",
  "overpayment_refund",
  "untraceable_payment",
  "numbered_template",
  "timestamp_template",
  "username_greeting",
  "lookup_flagged",
  "high_risk",
] as const;

export type HarmReason = (typeof HARM_REASONS)[number];

export type DealHarm = { level: HarmLevel; reasons: HarmReason[] };

const isHarmReason = (code: string): code is HarmReason => (HARM_REASONS as readonly string[]).includes(code);

export function dealHarm(chat: { ai_evaluation: string | null; security_check?: unknown }): DealHarm | null {
  const security = normalizeSecurityCheck(chat.security_check ?? null);
  const reasons: HarmReason[] = [];
  let hard = false;

  for (const r of security?.sponsorVerdict?.reasons ?? []) {
    if (r.weight !== "avoid") continue;
    hard = true;
    if (isHarmReason(r.code) && !reasons.includes(r.code)) reasons.push(r.code);
  }
  if (security?.sponsorVerdict?.verdict === "avoid") hard = true;
  if (security?.safeBrowsing?.flagged) {
    hard = true;
    if (!reasons.includes("lookup_flagged")) reasons.push("lookup_flagged");
  }

  if (hard) return { level: "harmful", reasons };
  if (chat.ai_evaluation === "red") return { level: "caution", reasons: ["high_risk"] };
  return null;
}

/**
 * For list rows. The inbox query reads only the two small JSON fields this
 * needs (`harmful` arrives precomputed); the preview hands over whole rows.
 */
export function isHarmfulListItem(chat: { ai_evaluation: string | null; harmful?: boolean; security_check?: unknown }): boolean {
  if (typeof chat.harmful === "boolean") return chat.harmful;
  return dealHarm(chat)?.level === "harmful";
}
