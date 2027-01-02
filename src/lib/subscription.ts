/**
 * Pure date math for subscription expiry — no secrets or Supabase access, so
 * (unlike most of src/lib) this deliberately carries no "server-only" guard:
 * it needs to be directly unit-testable under plain `node --test`, which
 * throws on any module that imports "server-only" (Next's bundler is what
 * swaps that package for a no-op; plain Node never does).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** ISO timestamp `days` days from now — used to set subscription_expires_at. */
export function daysFromNow(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

/** Whole days remaining until `iso`, rounded up. Negative once it has passed. */
export function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / DAY_MS);
}

/**
 * New expiry when an admin renews/extends by `days`.
 *
 * Extends from the CURRENT expiry if it is still in the future, otherwise
 * from now — a user with 10 days left who gets a 30-day renewal ends up with
 * 40 days left, not 30. Renewing adds paid time; it should never discard
 * time already paid for.
 */
export function extendExpiry(currentExpiresAt: string | null, days: number): string {
  const now = Date.now();
  const currentMs = currentExpiresAt ? new Date(currentExpiresAt).getTime() : now;
  const base = currentMs > now ? currentMs : now;
  return new Date(base + days * DAY_MS).toISOString();
}

/**
 * True while a subscription end date is still in the future. A missing date
 * means never activated, which is inactive (owner decision, 2026-12-02: a
 * creator's tools are locked until an admin activates the subscription).
 */
export function isSubscriptionActive(expiresAt: string | null | undefined, now: number = Date.now()): boolean {
  if (!expiresAt) return false;
  const t = new Date(expiresAt).getTime();
  return Number.isFinite(t) && t > now;
}

/**
 * A creator whose subscription is not active. Companies and admins are never
 * locked. Since 2027-01-02 this locks only the daily content tools
 * (lib/billing/free-tier.ts), not the whole product.
 */
export function isCreatorLocked(profile: { role: string | null; subscription_expires_at?: string | null }, now: number = Date.now()): boolean {
  return profile.role === "creator" && !isSubscriptionActive(profile.subscription_expires_at, now);
}

/** Length of the free first month, in days (FREE_MONTHS in lib/billing/pricing.ts is 1). */
export const FREE_MONTH_DAYS = 30;

/**
 * The first free month (owner decision, 2026-12-23): Terms §7 and the plans
 * page say a creator's first month is free, so a creator whose account is
 * approved gets it at once instead of waiting for an admin to activate it.
 *
 * Returns the new end date, or null when nothing should be granted: not a
 * creator, or a subscription was set before (active or ended). A missing date
 * is the only "never activated" signal, so the grant can happen once per
 * account and never stacks on a paid month.
 */
export function firstFreeMonthEnd(
  profile: { role: string | null; subscription_expires_at?: string | null },
  freeMonths: number,
  now: number = Date.now(),
): string | null {
  if (profile.role !== "creator" || profile.subscription_expires_at || freeMonths < 1) return null;
  return new Date(now + freeMonths * FREE_MONTH_DAYS * DAY_MS).toISOString();
}
