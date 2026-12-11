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
