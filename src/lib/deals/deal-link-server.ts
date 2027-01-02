import "server-only";

import { siteUrl } from "@/lib/constants/site";
import { dealLinkSecret, signDealLink, verifyDealLink, type DealLinkCheck } from "./deal-link";

/**
 * Server side of the "complete the deal" link (deal-link.ts). Kept apart so
 * the pure signing and claim rules stay testable under plain `node --test`.
 */

function secret(): Buffer | null {
  return dealLinkSecret(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** The link a relayed reply carries, or null when no signing key is configured (the reply still goes). */
export function completeDealUrl(chatId: string): string | null {
  const key = secret();
  if (!key) return null;
  try {
    return `${siteUrl()}/deal/${signDealLink(key, chatId)}`;
  } catch {
    return null;
  }
}

export function checkDealLink(token: string): DealLinkCheck {
  const key = secret();
  if (!key) return { ok: false, reason: "invalid" };
  return verifyDealLink(key, token);
}
