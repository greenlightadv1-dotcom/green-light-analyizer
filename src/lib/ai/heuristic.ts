import type { AiEvaluation } from "@/lib/types/database";
import { overlapWith } from "../media-kit/countries.ts";
import type { EvaluationInput, EvaluationResult } from "./types";
import { capRiskByVerification, highValueBasisUsd } from "./rules.ts";
import {
  DEFAULT_NICHE_CPM_USD,
  NICHE_CPM_USD,
  TYPE_MULTIPLIER,
  engagementMultiplier,
  marketRate,
} from "./market-rates.ts";

/**
 * The rule-based engine (§5.4 fallback), moved out of evaluate.ts so it is
 * pure and unit-tested directly (heuristic.test.ts). evaluate.ts still owns
 * when it runs.
 */

// --- Heuristic fallback ----------------------------------------------------

/**
 * The market table lives in market-rates.ts, with its sources. These names
 * stay exported here because the rest of the app imports them from here.
 */
export const CATEGORY_CPM = NICHE_CPM_USD;
export const DEFAULT_CPM = DEFAULT_NICHE_CPM_USD;
export { TYPE_MULTIPLIER };

/**
 * Deterministic pricing used when every configured provider is unreachable,
 * or when none is configured at all.
 *
 * This is NOT the AI Co-Pilot and must never be presented as it — the result
 * carries engine: "heuristic" so the UI can say so. It exists so the whole
 * flow is testable and the product is usable before the key lands.
 */
export function heuristicEvaluate(input: EvaluationInput): EvaluationResult {
  const views = input.avg_views ?? 0;

  const geoSource = input.audience_verified
    ? input.verified_top_countries
    : input.declared_top_countries;
  const overlap = overlapWith(geoSource, input.target_countries);

  // What the market pays for this deliverable from this audience
  // (market-rates.ts: niche, deliverable, audience region, creator size).
  const market = marketRate({
    avgViews: views,
    category: input.content_category,
    sponsorshipType: input.sponsorship_type,
    audienceCountries: geoSource,
    contentLanguage: input.content_language,
  });

  // Engagement above ~4% is healthy; below ~1% suggests inflated followers (§7.1).
  const engagement = input.engagement_rate ?? 3;
  const engagementMult = engagementMultiplier(engagement);

  // Audience outside the target countries is worth less to this sponsor, but
  // never zero — the creator still delivers the impressions.
  const geoMult = overlap === null ? 0.85 : 0.4 + 0.6 * overlap;

  const base = (market?.usd ?? 0) * engagementMult * geoMult;
  const mid = Math.max(Math.round(base / 10) * 10, 25);

  const ar = input.locale === "ar";
  let risk: AiEvaluation = "yellow";
  const reasons: string[] = [];

  if (overlap !== null && overlap >= 0.5 && engagement >= 2) {
    risk = "green";
    reasons.push(
      ar
        ? `${Math.round(overlap * 100)}% من الجمهور موجود في الدول التي يستهدفها هذا الراعي`
        : `${Math.round(overlap * 100)}% of the audience sits in the countries this sponsor is targeting`,
    );
  } else if (overlap !== null && overlap < 0.2) {
    risk = "red";
    reasons.push(
      ar
        ? `${Math.round(overlap * 100)}% فقط من الجمهور في الدول المستهدفة للراعي`
        : `only ${Math.round(overlap * 100)}% of the audience is in the sponsor's target countries`,
    );
  }
  if (engagement < 1) {
    risk = "red";
    reasons.push(
      ar
        ? `نسبة التفاعل ${engagement}% منخفضة لدرجة تشير إلى أن الوصول مضخّم`
        : `engagement of ${engagement}% is low enough to suggest inflated reach`,
    );
  }
  // Missing reach is a gap in *our* data, not a fact about the offer, so it
  // never makes an offer red by itself (D6). It does hold the rating below
  // green: the price above has nothing to stand on.
  if (!views) {
    if (risk === "green") risk = "yellow";
    reasons.push(
      ar
        ? "لا توجد أرقام وصول مسجّلة لهذا الصانع بعد، فالسعر تقدير أدنى"
        : "no reach figures are on file for this creator yet, so the price is a floor estimate",
    );
  }

  const capped = capRiskByVerification(
    risk,
    input.audience_verified,
    highValueBasisUsd(mid, input.offered_amount_usd),
  );

  return {
    recommended_price_usd: mid,
    price_range_usd: {
      low: Math.round((mid * 0.8) / 5) * 5,
      high: Math.round((mid * 1.35) / 5) * 5,
    },
    risk: capped.risk,
    risk_capped: capped.risk_capped,
    reasoning: reasons.length
      ? ar
        ? `تقدير قائم على القواعد: ${reasons.join("؛ ")}.`
        : `Rule-based estimate: ${reasons.join("; ")}.`
      : ar
        ? "تقدير قائم على القواعد من الوصول وجدول أسعار السوق: المجال ونوع المنتج المطلوب ودول الجمهور وحجم الصانع."
        : "Rule-based estimate from reach and the market rate table: niche, deliverable, audience countries and creator size.",
    geo_basis: input.audience_verified
      ? "verified"
      : geoSource?.length
        ? "declared"
        : "none",
    engine: "heuristic",
  };
}

// --- Entry point -----------------------------------------------------------
