/**
 * What a creator gets without a subscription, and what the subscription adds
 * (owner decision, 2027-01-02). Pure, no I/O, so `node --test` runs it.
 *
 * Free for every approved creator: the offer analyzer (pasted offers and
 * offers forwarded to the inbound alias), the deal rooms and negotiation
 * replies, the media kit and its public page, opportunities and deals with
 * companies, the wallet ledger, settings and support. Green Light earns from
 * the 10% platform fee on deals (lib/plans.ts), so the things that lead to a
 * deal stay free.
 *
 * The subscription (lib/billing/pricing.ts) unlocks the daily content tools
 * listed in PAID_TOOL_PATHS. Before this, a creator without an active
 * subscription was locked out of the whole product (2026-12-02).
 */

/** Offers a creator without a subscription can analyse by hand in one day. */
export const FREE_MANUAL_ANALYSES_PER_DAY = 10;

/**
 * New offers from email (new senders, after the spam screen) a creator without
 * a subscription gets analysed in one day. Replies in an existing deal room
 * never count. Over the limit, the mail is held, listed in the held panel and
 * can still be pasted into the analyzer.
 */
export const FREE_EMAIL_OFFERS_PER_DAY = 20;

/**
 * The daily content tools: each path and every page beneath it needs an active
 * subscription. Kept in one place so the pages, their server actions, the nav
 * lock marks and the pricing copy agree.
 *
 *   /g-room        G room and its views chart
 *   /content-plan  Content plan (and its news strip)
 *   /content       Ideas board (with the news cards)
 *   /my-style      My style (content style, voice from videos, news niches)
 */
export const PAID_TOOL_PATHS = ["/g-room", "/content-plan", "/content", "/my-style"] as const;
export type PaidToolPath = (typeof PAID_TOOL_PATHS)[number];

/** True when `pathname` (with or without the /preview prefix) is a paid tool or beneath one. */
export function isPaidToolPath(pathname: string): boolean {
  const path = pathname.replace(/^\/preview(?=\/|$)/, "") || "/";
  return PAID_TOOL_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

/** The paid tool a path belongs to, for the "this tool needs a subscription" page. */
export function paidToolOf(pathname: string): PaidToolPath | null {
  const path = pathname.replace(/^\/preview(?=\/|$)/, "") || "/";
  return PAID_TOOL_PATHS.find((p) => path === p || path.startsWith(`${p}/`)) ?? null;
}
