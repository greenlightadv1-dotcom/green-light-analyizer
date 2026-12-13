import { isAccountSecurityMail } from "../email/account-mail.ts";
import { unreplyableReason } from "../email/newsletter-filter.ts";

/**
 * Message notifications that should never have been raised: rooms opened for a
 * newsletter or a no-reply robot, or for a sign-in code mail, before the intake
 * filtered them (2026-12). The rooms and their mail are kept; only the
 * notification is left off the list, and a sign-in code never shows.
 *
 * Pure, so the rule is unit-tested and the page and the bell agree.
 */
export function isJunkMessageNotification(input: { kind: string; sender: string | null; headline: string | null }): boolean {
  if (input.kind !== "message_received") return false;
  if (input.sender && unreplyableReason(input.sender)) return true;
  return isAccountSecurityMail({ from: input.sender, subject: input.headline ?? "" });
}
