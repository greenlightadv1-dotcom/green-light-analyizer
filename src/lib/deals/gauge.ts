/** Offer vs. the platform's recommended price, as a verdict a person can read at a glance. Pure. */
export type OfferGauge = {
  verdict: "below" | "fair" | "above";
  /** Whole percent distance from the recommendation (always >= 0). */
  pct: number;
  /** Offer as a share of the recommendation, clamped to 0..150 for the bar. */
  fill: number;
};

export function offerGauge(offered: number | null, recommended: number | null): OfferGauge | null {
  if (offered === null || recommended === null) return null;
  if (!Number.isFinite(offered) || !Number.isFinite(recommended) || offered <= 0 || recommended <= 0) return null;
  const ratio = offered / recommended;
  const pct = Math.round(Math.abs(1 - ratio) * 100);
  const verdict = ratio < 0.9 ? "below" : ratio > 1.1 ? "above" : "fair";
  return { verdict, pct, fill: Math.min(150, Math.round(ratio * 100)) };
}

/**
 * The deal-room dial: the needle's angle in degrees, from -90 (nothing
 * offered) through 0 (exactly the recommended price) to +90 (half again
 * above it). Pure, so the dial and its test agree.
 */
export function needleAngle(offered: number, recommended: number): number {
  if (!(offered > 0) || !(recommended > 0)) return -90;
  const ratio = Math.min(1.5, offered / recommended);
  return ratio <= 1 ? -90 + ratio * 90 : (ratio - 1) * 180;
}

/** Where a counter-offer sits against the recommended price, using the same 10% band as the verdict. */
export function counterZone(price: number, recommended: number): "below" | "fair" | "above" {
  const ratio = price / recommended;
  return ratio < 0.9 ? "below" : ratio > 1.1 ? "above" : "fair";
}
