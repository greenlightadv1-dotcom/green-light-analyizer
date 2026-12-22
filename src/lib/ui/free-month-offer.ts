/**
 * The landing page's "Apply now, get a month free" popup (owner request,
 * 2026-12-22). Pure rules only, so they run under plain `node --test`.
 *
 * The popup opens a few seconds after a visitor lands on "/", once per
 * browser: Skip, Escape, a backdrop click and the Apply button all record
 * that it was seen, and it never opens again in that browser. Bumping the
 * version in the key shows it once more to everyone (e.g. a new offer).
 *
 * The free month itself is not granted by code yet. An admin gives it by
 * hand when activating the account (Admin → Users, 30 days).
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
