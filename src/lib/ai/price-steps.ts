/**
 * "G shows the calculation" (v0.1.2, owner's release plan, 19 January 2027):
 * how the fair price was reached, step by step, in plain words. Pure, so it is
 * unit-tested directly.
 *
 * What it shows: the inputs the price rests on (views and where they came
 * from, niche, deliverable, audience, channel size, engagement, the sponsor's
 * countries, the follower floor, the creator's own price) and which way each
 * one moved the price. What it never shows: the market table's rates, the
 * multipliers or the weights (owner's decision of 27 December 2026: Green
 * Light's pricing method stays Green Light's). `price-steps.test.ts` fails if
 * a step carries a rate, a multiplier or a CPM.
 */
import type { EvaluationInput } from "./types";
import { fixedPrice, type FixedPrice } from "./heuristic.ts";
import { DEFAULT_NICHE_CPM_USD } from "./market-rates.ts";

export type StepEffect = "up" | "down" | "same" | "info";
export type PriceStep = { key: string; effect: StepEffect; params?: Record<string, string | number> };

/** The views' source, when the caller knows it (market-rates.pricingReach). */
export type StepsInput = EvaluationInput & {
  views_source?: "synced" | "typed" | "none";
  followers_source?: "synced" | "typed" | "none";
};

const num = (n: number) => Math.round(n).toLocaleString("en-US");
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** Within this much of the middle counts as "about normal", so small differences don't read as a push either way. */
const NEUTRAL = 0.08;
const dir = (ratio: number): StepEffect => (ratio > 1 + NEUTRAL ? "up" : ratio < 1 - NEUTRAL ? "down" : "same");

export function priceSteps(input: StepsInput, price: FixedPrice = fixedPrice(input)): PriceStep[] {
  const steps: PriceStep[] = [];
  const stats = price.stats;
  const market = stats?.market ?? null;

  // 1. What the price is built on: reach.
  if (stats?.basis === "live") {
    steps.push({ key: "live", effect: "info", params: { viewers: num(input.avg_ccv ?? 0) } });
  } else if (input.avg_views && input.avg_views > 0) {
    const source = input.views_source === "synced" ? "Synced" : input.views_source === "typed" ? "Typed" : "";
    const shorts = price.shorts === "shorts" ? "Shorts" : "";
    steps.push({ key: `views${shorts}${source}`, effect: "info", params: { views: num(input.avg_views), platform: input.platform ?? "" } });
  } else {
    steps.push({ key: "noViews", effect: "info" });
  }

  if (market) {
    // 2. Niche: what sponsors pay per view in this niche, against the middle of all niches.
    steps.push({ key: "niche", effect: dir(market.nicheCpmUsd / DEFAULT_NICHE_CPM_USD), params: { niche: input.content_category ?? "" } });
    // 3. Deliverable: against a mention inside a video.
    steps.push({ key: "deliverable", effect: dir(market.typeMultiplier), params: { type: input.sponsorship_type } });
    // 4. Where the audience is: against a US audience, the market data's base.
    const region = market.region.basis === "audience" ? (input.audience_verified ? "regionVerified" : "regionDeclared") : market.region.basis === "language" ? "regionLanguage" : "regionUnknown";
    steps.push({ key: region, effect: dir(market.region.multiplier) });
    // 5. Channel size: smaller channels earn more per view.
    steps.push({ key: `size_${market.tier}`, effect: dir(market.tierMultiplier) });
  }

  // 6. Engagement, against the platform's normal level.
  if (stats && stats.basis !== "live") {
    if (typeof input.engagement_rate === "number" && Number.isFinite(input.engagement_rate)) {
      const e = dir(stats.engagementMultiplier);
      steps.push({ key: e === "up" ? "engagementHigh" : e === "down" ? "engagementLow" : "engagementNormal", effect: e, params: { rate: `${input.engagement_rate}%` } });
    } else {
      steps.push({ key: "engagementUnknown", effect: "same" });
    }
  }

  // 7. The sponsor's countries.
  if (price.overlap === null || !input.target_countries?.length) steps.push({ key: "targetNone", effect: "same" });
  else steps.push({ key: "targetOverlap", effect: price.overlap >= 0.999 ? "same" : "down", params: { pct: `${Math.round(price.overlap * 100)}%` } });

  // 8. The follower floor, when it set the price.
  if (stats?.basis === "followers") {
    steps.push({ key: input.followers_source === "typed" ? "floorTyped" : "floor", effect: "up", params: { followers: num(input.followers ?? 0) } });
  }

  // 9. The creator's own price, when it is higher.
  if (price.basis === "creator" && input.creator_rate_usd) {
    steps.push({ key: "ownRate", effect: "up", params: { rate: usd(input.creator_rate_usd), stats: usd(price.stats_price_usd) } });
  }

  // 10. The answer.
  steps.push({
    // With no reach on file the number is only Green Light's minimum.
    key: !stats && price.basis !== "creator" ? "resultNone" : "result",
    effect: "info",
    params: { price: usd(price.recommended_price_usd), low: usd(price.price_range_usd.low), high: usd(price.price_range_usd.high) },
  });
  return steps;
}
