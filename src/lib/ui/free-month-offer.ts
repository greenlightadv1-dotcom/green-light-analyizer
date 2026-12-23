/**
 * The landing page's "Apply now, get a month free" popup (owner request,
 * 2026-12-22). Pure rules only, so they run under plain `node --test`.
 *
 * The popup opens a few seconds after a visitor lands on "/", once per
 * browser: Skip, Escape, a backdrop click and the Apply button all record
 * that it was seen, and it never opens again in that browser. Bumping the
 * version in the key shows it once more to everyone (e.g. a new offer).
 *
 * Apply also sets a cookie (FREE_MONTH_OFFER_COOKIE). When that browser then
 * opens a creator account on Get Started (email form, Google or Apple), the
 * account is marked as coming from the offer, and its free month starts by
 * itself when a reviewer approves it (lib/billing/free-month.ts). Only these
 * accounts get it (owner decision, 2026-12-23).
 */

export const FREE_MONTH_STORAGE_KEY = "gl.freeMonthOffer.v1";

/** How long after the page opens before the popup appears. */
export const FREE_MONTH_DELAY_MS = 4000;

/** Where "Apply now" goes: the creator journey of Get Started. */
export const FREE_MONTH_APPLY_HREF = "/get-started/creator";

export type FreeMonthOutcome = "skipped" | "applied";

/** True when the visitor has not answered the popup in this browser yet. */
export function shouldShowFreeMonthOffer(stored: string | null | undefined): boolean {
  return stored !== "skipped" && stored !== "applied";
}

/**
 * Read the saved answer. Storage can throw (Safari private mode, blocked
 * cookies); then the popup still shows, and simply may show again later.
 */
export function readFreeMonthOutcome(storage: Pick<Storage, "getItem"> | null | undefined): string | null {
  try {
    return storage?.getItem(FREE_MONTH_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** Save the answer, ignoring storage that refuses writes. */
export function saveFreeMonthOutcome(storage: Pick<Storage, "setItem"> | null | undefined, outcome: FreeMonthOutcome): void {
  try {
    storage?.setItem(FREE_MONTH_STORAGE_KEY, outcome);
  } catch {
    // Nothing to do: the worst case is the popup showing again on a later visit.
  }
}

/** Set by Apply; read by the server when a creator account is created. */
export const FREE_MONTH_OFFER_COOKIE = "gl_offer";
export const FREE_MONTH_OFFER_VALUE = "free_month_v1";
/** How long after pressing Apply the offer still counts: 30 days. */
export const FREE_MONTH_OFFER_MAX_AGE_S = 30 * 24 * 60 * 60;

/**
 * The cookie string Apply writes. SameSite=None on https so it also reaches
 * Apple's sign-in, which comes back as a cross-site form POST; it holds no
 * secret, only that this browser pressed Apply.
 */
export function freeMonthOfferCookie(secure: boolean): string {
  const base = `${FREE_MONTH_OFFER_COOKIE}=${FREE_MONTH_OFFER_VALUE}; Path=/; Max-Age=${FREE_MONTH_OFFER_MAX_AGE_S}`;
  return secure ? `${base}; SameSite=None; Secure` : `${base}; SameSite=Lax`;
}

/** True when a cookie value says this browser pressed Apply on the offer. */
export function isFreeMonthOfferCookie(value: string | null | undefined): boolean {
  return value === FREE_MONTH_OFFER_VALUE;
}

/** The app_metadata key an offer account carries (service-role writable only). */
export const FREE_MONTH_OFFER_METADATA = { offer: FREE_MONTH_OFFER_VALUE } as const;

/** True when an auth user's app_metadata marks it as coming from the offer. */
export function cameFromFreeMonthOffer(appMetadata: unknown): boolean {
  return !!appMetadata && typeof appMetadata === "object" && (appMetadata as { offer?: unknown }).offer === FREE_MONTH_OFFER_VALUE;
}
