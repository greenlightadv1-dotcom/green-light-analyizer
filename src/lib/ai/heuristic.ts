import type { AiEvaluation } from "@/lib/types/database";
import { overlapWith } from "../media-kit/countries.ts";
import type { EvaluationInput, EvaluationResult } from "./types";
import { capRiskByVerification, highValueBasisUsd } from "./rules.ts";
import {
  DEFAULT_NICHE_CPM_USD,
  NICHE_CPM_USD,
  TYPE_MULTIPLIER,
  isYoutubeShort,
  roundPrice,
  statsPrice,
  type StatsPrice,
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

export type FixedPrice = {
  /** The price that counts, USD. */
  recommended_price_usd: number;
  price_range_usd: { low: number; high: number };
  /** The stats price before the creator-price rule, rounded. */
  stats_price_usd: number;
  /** What the stats price rests on; null when there are neither views nor followers. */
  stats: StatsPrice | null;
  /** Share of the audience in the sponsor's target countries; null when none were given. */
  overlap: number | null;
  /** Whose price counts: the creator's own (rate card) or the stats. */
  basis: "creator" | "stats";
  /**
   * A YouTube Short only: "shorts" when its views are the channel's Shorts
   * reach, "fallback" when the channel has no Shorts figure yet and every
   * recent upload's reach stands in (v0.0.1). null for anything else.
   */
  shorts: "shorts" | "fallback" | null;
};

/**
 * The one price for an offer (owner request, 2026-12-21): the same inputs
 * always give the same number, whichever engine answers. The AI rates risk and
 * explains; it does not set this number.
 *
 * - The stats price: market-rates.statsPrice() (views price, never below the
 *   follower floor), times the share of the audience the sponsor wants
 *   (Green Light rule, not market data: 0.4 + 0.6 × overlap; no adjustment when
 *   the sponsor named no countries, so the analyzer and the rate card agree).
 * - The owner's rule: the creator's own price for this deliverable counts,
 *   unless the stats price is higher.
 */
export function fixedPrice(input: EvaluationInput): FixedPrice {
  const geoSource = input.audience_verified ? input.verified_top_countries : input.declared_top_countries;
  const overlap = overlapWith(geoSource, input.target_countries);

  const stats = statsPrice({
    platform: input.platform ?? null,
    avgViews: input.avg_views,
    followers: input.followers ?? null,
    category: input.content_category,
    sponsorshipType: input.sponsorship_type,
    audienceCountries: geoSource,
    contentLanguage: input.content_language,
    engagementRate: input.engagement_rate,
    avgCcv: input.avg_ccv,
  });

  // Audience outside the target countries is worth less to this sponsor, but
  // never zero: the creator still delivers the impressions.
  const geoMult = overlap === null ? 1 : 0.4 + 0.6 * overlap;
  // A live mention is priced on live viewers (stats.viewsUsd holds that price);
  // only a "followers" basis means the follower floor set the number.
  const raw = stats ? (stats.basis === "followers" ? (stats.floorUsd as number) : (stats.viewsUsd as number)) : 0;
  const statsUsd = roundPrice(raw * geoMult);

  const creator = input.creator_rate_usd && input.creator_rate_usd > 0 ? input.creator_rate_usd : null;
  const basis: FixedPrice["basis"] = creator !== null && creator > statsUsd ? "creator" : "stats";
  const mid = basis === "creator" ? (creator as number) : statsUsd;

  return {
    recommended_price_usd: mid,
    price_range_usd: {
      low: Math.round((mid * 0.8) / 5) * 5,
      high: Math.round((mid * 1.35) / 5) * 5,
    },
    stats_price_usd: statsUsd,
    stats,
    overlap,
    basis,
    shorts: isYoutubeShort(input.platform, input.sponsorship_type) ? (input.views_kind === "shorts" ? "shorts" : "fallback") : null,
  };
}

/** One plain line on what the price rests on, in the reader's language. */
export function priceBasisLine(price: FixedPrice, locale?: string): string {
  const ar = locale === "ar";
  if (price.basis === "creator") {
    return ar
      ? `السعر هو سعرك أنت لهذا النوع من الإعلان، لأنه أعلى من سعر الإحصائيات ($${price.stats_price_usd}).`
      : `The price is your own price for this deliverable, because it is higher than the stats price ($${price.stats_price_usd}).`;
  }
  if (price.stats?.basis === "live") {
    return ar
      ? "السعر من متوسط المشاهدين في البث المباشر، بسعر Streamforge لكل مشاهد في الساعة لبث مدته ساعتين."
      : "The price comes from average live viewers, at Streamforge's rate per viewer per hour for a two-hour stream.";
  }
  if (price.stats?.basis === "followers") {
    return ar
      ? "السعر من أقل سعر صفقات حقيقية لصانع بحجم الجمهور ده، لأن سعر المشاهدات أقل منه."
      : "The price is the lowest real-deal fee for a creator with this audience size, because the views price is lower.";
  }
  const line = ar
    ? "السعر من جدول أسعار السوق: المشاهدات والمجال ونوع الإعلان والمنصة ودول الجمهور وحجم الصانع والتفاعل."
    : "The price comes from the market rate table: views, niche, deliverable, platform, audience countries, creator size and engagement.";
  return price.stats?.basis === "views" ? `${line}${shortsLine(price, ar)}` : line;
}

/** For a YouTube Short, which views the price used (v0.0.1); empty otherwise. */
function shortsLine(price: FixedPrice, ar: boolean): string {
  if (price.shorts === "shorts") {
    return ar
      ? " مشاهدات الـ Shorts هنا هي وسيط مشاهدات أحدث مقاطع Shorts في قناتك، وليست متوسط الفيديوهات الطويلة."
      : " For this Short, the views are the median of your newest Shorts, not your long videos.";
  }
  if (price.shorts === "fallback") {
    return ar
      ? " لا توجد أرقام Shorts مسجّلة لقناتك بعد (نحتاج 3 مقاطع Shorts على الأقل في آخر 50 رفعًا)، فالسعر من وسيط آخر رفعاتك بسعر الـ Shorts."
      : " No Shorts figures are on file for your channel yet (it takes at least 3 Shorts in your last 50 uploads), so this uses your recent uploads' median at the Shorts rate.";
  }
  return "";
}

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

  const price = fixedPrice(input);
  const overlap = price.overlap;
  const mid = price.recommended_price_usd;

  // Below ~1% suggests inflated followers (§7.1); unknown is read as normal.
  const engagement = input.engagement_rate ?? 3;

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
    price_range_usd: price.price_range_usd,
    risk: capped.risk,
    risk_capped: capped.risk_capped,
    reasoning: reasons.length
      ? ar
        ? `تقدير قائم على القواعد: ${reasons.join("؛ ")}. ${priceBasisLine(price, input.locale)}`
        : `Rule-based estimate: ${reasons.join("; ")}. ${priceBasisLine(price, input.locale)}`
      : ar
        ? `تقدير قائم على القواعد. ${priceBasisLine(price, input.locale)}`
        : `Rule-based estimate. ${priceBasisLine(price, input.locale)}`,
    geo_basis: input.audience_verified
      ? "verified"
      : geoSource?.length
        ? "declared"
        : "none",
    engine: "heuristic",
  };
}

// --- Entry point -----------------------------------------------------------
