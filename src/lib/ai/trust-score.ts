export type TrustBand = "low" | "medium" | "high";

/**
 * The score a creator sees must not change when they press "re-run": the model
 * scores the same free-mail sender 30, 52, 45, 52, 35 on five runs. So the
 * measured facts decide what they can, and the model's number is only a coarse
 * input that is rounded and clamped:
 *   - flagged by Safe Browsing: very low, fixed;
 *   - a free webmail domain identifies no company: fixed 40;
 *   - a domain the model does not recognise: 30–50, rounded to tens;
 *   - a recognised company: rounded to fives.
 * The band always follows the score (the model's own band disagreed with its
 * score, e.g. a "medium" label on a red 30%).
 */
export function stableTrustScore(
  raw: number,
  ctx: { isFreeEmail: boolean; isKnown: boolean; flagged: boolean },
): number {
  if (ctx.flagged) return 10;
  if (ctx.isFreeEmail) return 40;
  const n = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 50;
  if (!ctx.isKnown) return Math.max(30, Math.min(50, Math.round(n / 10) * 10));
  return Math.round(n / 5) * 5;
}

export function bandFromScore(score: number): TrustBand {
  return score < 40 ? "low" : score < 70 ? "medium" : "high";
}

