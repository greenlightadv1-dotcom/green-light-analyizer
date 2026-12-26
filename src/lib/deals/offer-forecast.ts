import type { CountryShare, SponsorshipType } from "@/lib/types/database";
import { fixedPrice } from "../ai/heuristic.ts";
import { SYNCED_STATS_FRESH_MS, isYoutubeShort, pricingReach } from "../ai/market-rates.ts";
import type { EvaluationInput } from "../ai/types.ts";
import { isVerifiedGeoFresh } from "../oauth/youtube-freshness.ts";
import { kitPricingFields, type RateKitStats } from "./rate-card.ts";

/**
 * Price and views forecast before a company offers (owner's release plan,
 * v0.1.0, 5 January 2027: "Price and views forecast before you offer").
 *
 * On Discover, while a company fills in "Send an offer", it sees what the
 * deliverable it picked is likely to bring (expected views, from the
 * creator's own recent numbers) and what a fair price is, before it writes
 * the message or asks the Co-Pilot.
 *
 * - The price is fixedPrice() on exactly the input the Co-Pilot preview
 *   builds (evaluationInputFromKit, shared with buildEvaluationInput), so the
 *   forecast and the preview can never show two different fair prices.
 * - Expected views are only ever the platforms' own counts or what the
 *   creator typed, labelled as such. A range is the middle half of the recent
 *   uploads (0060, 25th–75th percentile); with only a median on file the
 *   forecast shows that one typical figure and says the range is missing.
 *   Anything else is "not available" with the reason, never a guess.
 *
 * Pure (no React, no network): it runs in the browser as the company types,
 * and is unit-tested directly (offer-forecast.test.ts).
 */

/** The media_kits fields the forecast and the preview price from. Companies read them under 0010. */
export type ForecastKit = RateKitStats & {
  platform: string | null;
  rate_card?: unknown;
  recent_views_sample?: number | null;
  shorts_views_sample?: number | null;
  /** 0060: the middle half of the views the medians are taken from. */
  recent_views_low?: number | null;
  recent_views_high?: number | null;
  shorts_views_low?: number | null;
  shorts_views_high?: number | null;
};

const FORECAST_KEYS = [
  "platform", "avg_views", "subscriber_count", "public_follower_count", "public_follower_count_at",
  "recent_median_views", "stats_synced_at", "youtube_stats_synced_at", "declared_follower_count",
  "shorts_median_views", "avg_ccv", "engagement_rate", "content_category", "content_language",
  "declared_top_countries", "verified_top_countries", "audience_verified", "verified_geo_synced_at",
  "rate_card", "recent_views_sample", "shorts_views_sample", "recent_views_low", "recent_views_high",
  "shorts_views_low", "shorts_views_high",
] as const satisfies readonly (keyof ForecastKit)[];

/**
 * Only the fields the forecast prices from, to hand to the browser. All of
 * them are already readable by the company (0010's media_kits policy); this
 * keeps the page from carrying anything else on the row.
 */
export function forecastFields(kit: ForecastKit): ForecastKit {
  const out: Record<string, unknown> = {};
  for (const key of FORECAST_KEYS) if (kit[key] !== undefined) out[key] = kit[key];
  return out as ForecastKit;
}

/**
 * The kit an offer to this creator is priced on: the one with the most
 * average views, kits without a figure last. buildEvaluationInput asks the
 * database for the same order.
 */
export function pickOfferKit<K extends { avg_views?: number | null }>(kits: readonly K[]): K | null {
  let best: K | null = null;
  for (const kit of kits) {
    const views = kit.avg_views ?? null;
    const bestViews = best ? (best.avg_views ?? null) : null;
    if (best === null || (views !== null && (bestViews === null || views > bestViews))) best = kit;
  }
  return best;
}

/**
 * The evaluation input for an offer, from the kit it is priced on. The one
 * mapping the Co-Pilot preview, an emailed offer's pricing and this forecast
 * share. Verified geography counts only while fresh (G1).
 */
export function evaluationInputFromKit(
  kit: ForecastKit | null | undefined,
  deal: { sponsorship_type: SponsorshipType; target_countries: string[] | null; offer_text: string },
  now: Date = new Date(),
): EvaluationInput {
  const audienceVerified = isVerifiedGeoFresh(kit, now);
  return {
    // Synced reach first, the follower count and the creator's own price (rate-card.ts).
    ...kitPricingFields(kit, deal.sponsorship_type, now),
    avg_ccv: kit?.avg_ccv ?? null,
    engagement_rate: (kit?.engagement_rate as number | null | undefined) ?? null,
    content_category: kit?.content_category ?? null,
    content_language: kit?.content_language ?? null,
    declared_top_countries: (kit?.declared_top_countries as CountryShare[] | null | undefined) ?? null,
    verified_top_countries: audienceVerified ? ((kit?.verified_top_countries as CountryShare[] | null | undefined) ?? null) : null,
    audience_verified: audienceVerified,
    sponsorship_type: deal.sponsorship_type,
    target_countries: deal.target_countries,
    offer_text: deal.offer_text,
  };
}

/** Why there is no views forecast for this deliverable. */
export type ViewsUnavailableReason =
  /** "Other" has no fixed meaning, so nothing to forecast. */
  | "other_type"
  /** No platform here reports story views, and none is ever guessed. */
  | "story"
  /** A live mention needs average live viewers, and the creator has none on file. */
  | "no_live"
  /** A YouTube Short needs the channel's Shorts views (at least 3 recent Shorts), and there are none. */
  | "no_shorts"
  /** No views on file for this creator at all. */
  | "no_views";

export type ViewsForecast =
  | {
      available: true;
      /** What is counted: views per upload, views per Short, or average live viewers. */
      kind: "views" | "shorts" | "live_viewers";
      /** "synced": the platform's own counts from a fresh sync. "self_reported": typed by the creator. */
      source: "synced" | "self_reported";
      /** The median (or the typed average): what one upload usually gets. */
      typical: number;
      /** The middle half of recent uploads; null when only the median is on file. */
      low: number | null;
      high: number | null;
      /** How many uploads the figures come from, when known. */
      sample: number | null;
      /** No range although the views are synced: it arrives with the next sync after 0060. */
      rangePending: boolean;
    }
  | { available: false; reason: ViewsUnavailableReason };

export type OfferForecast = {
  /** The platform of the kit the forecast (and the preview) prices on. */
  platform: string | null;
  views: ViewsForecast;
  /** The fair price, the same one the Co-Pilot preview gives; null when there is nothing to price on. */
  price: {
    recommendedUsd: number;
    lowUsd: number;
    highUsd: number;
    /** "creator": the creator's own price for this deliverable counts (it is above the stats price). */
    basis: "creator" | "stats";
    /** What the stats price rests on. */
    statsBasis: "views" | "followers" | "live" | null;
    /** A YouTube Short priced on every recent upload because the channel has no Shorts figure. */
    shortsFallback: boolean;
  } | null;
  /** Where the company's own amount sits against the fair range; null without an amount or a price. */
  offerPosition: "below" | "within" | "above" | null;
  /**
   * Cost per 1,000 expected views of the company's amount (or of the
   * recommended price when it typed none). A range when the views are; null
   * for live viewers or without views.
   */
  costPer1000: { amountUsd: number; fromOffer: boolean; lowUsd: number; highUsd: number } | null;
};

function positive(n: number | null | undefined): number | null {
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null;
}

/** A synced range, kept only when it is whole and contains the typical figure. */
function range(low: number | null | undefined, high: number | null | undefined, typical: number) {
  const lo = typeof low === "number" && Number.isFinite(low) && low >= 0 ? low : null;
  const hi = typeof high === "number" && Number.isFinite(high) && high > 0 ? high : null;
  if (lo === null || hi === null || lo > typical || hi < typical) return null;
  return { low: lo, high: hi };
}

function statsFresh(kit: ForecastKit, now: Date): boolean {
  const clock = kit.platform === "youtube" ? kit.youtube_stats_synced_at : kit.stats_synced_at;
  const at = clock ? Date.parse(clock) : NaN;
  return Number.isFinite(at) && now.getTime() - at < SYNCED_STATS_FRESH_MS;
}

/** What the deliverable is likely to bring, from the creator's own numbers only. */
export function viewsForecast(kit: ForecastKit | null | undefined, type: SponsorshipType, now: Date = new Date()): ViewsForecast {
  if (type === "other") return { available: false, reason: "other_type" };
  if (type === "story_share") return { available: false, reason: "story" };
  if (!kit) return { available: false, reason: type === "live_mention" ? "no_live" : "no_views" };

  if (type === "live_mention") {
    // Average live viewers are typed by the creator on every platform today.
    const ccv = positive(kit.avg_ccv);
    if (ccv === null) return { available: false, reason: "no_live" };
    return { available: true, kind: "live_viewers", source: "self_reported", typical: Math.round(ccv), low: null, high: null, sample: null, rangePending: false };
  }

  const fresh = statsFresh(kit, now);
  if (isYoutubeShort(kit.platform, type)) {
    // A Short's views are the channel's Shorts views or nothing: long videos
    // reach a different audience, so they never stand in for a forecast.
    const shorts = fresh ? positive(kit.shorts_median_views) : null;
    if (shorts === null) return { available: false, reason: "no_shorts" };
    const r = range(kit.shorts_views_low, kit.shorts_views_high, shorts);
    return {
      available: true,
      kind: "shorts",
      source: "synced",
      typical: shorts,
      low: r?.low ?? null,
      high: r?.high ?? null,
      sample: positive(kit.shorts_views_sample),
      rangePending: r === null,
    };
  }

  const reach = pricingReach(kit, now, type);
  const typical = positive(reach.avgViews);
  if (typical === null) return { available: false, reason: "no_views" };
  if (reach.viewsSource !== "synced") {
    return { available: true, kind: "views", source: "self_reported", typical, low: null, high: null, sample: null, rangePending: false };
  }
  const r = range(kit.recent_views_low, kit.recent_views_high, typical);
  return {
    available: true,
    kind: "views",
    source: "synced",
    typical,
    low: r?.low ?? null,
    high: r?.high ?? null,
    sample: positive(kit.recent_views_sample),
    rangePending: r === null,
  };
}

/** Two-letter country codes from what the company typed, as the preview reads them. */
export function parseTargetCountries(input: string): string[] {
  return input
    .split(/[,\n]/)
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean)
    .slice(0, 20);
}

function money(n: number): number {
  return n >= 100 ? Math.round(n) : Math.round(n * 100) / 100;
}

/**
 * The whole forecast for one deliverable. `offeredUsd` is the amount the
 * company typed, if any; `targetCountries` narrows the price exactly as it
 * does in the preview.
 */
export function offerForecast(input: {
  kit: ForecastKit | null | undefined;
  type: SponsorshipType;
  targetCountries?: string[] | null;
  offeredUsd?: number | null;
  now?: Date;
}): OfferForecast {
  const now = input.now ?? new Date();
  const kit = input.kit ?? null;
  const views = viewsForecast(kit, input.type, now);

  const evaluation = evaluationInputFromKit(kit, {
    sponsorship_type: input.type,
    target_countries: input.targetCountries?.length ? input.targetCountries : null,
    offer_text: "",
  }, now);
  const fixed = fixedPrice(evaluation);
  const price =
    fixed.recommended_price_usd > 0 && (fixed.stats || fixed.basis === "creator")
      ? {
          recommendedUsd: fixed.recommended_price_usd,
          lowUsd: fixed.price_range_usd.low,
          highUsd: fixed.price_range_usd.high,
          basis: fixed.basis,
          statsBasis: fixed.stats?.basis ?? null,
          shortsFallback: fixed.shorts === "fallback",
        }
      : null;

  const offered = positive(input.offeredUsd);
  const offerPosition =
    offered === null || price === null ? null : offered < price.lowUsd ? "below" : offered > price.highUsd ? "above" : "within";

  let costPer1000: OfferForecast["costPer1000"] = null;
  const amount = offered ?? price?.recommendedUsd ?? null;
  if (amount !== null && views.available && views.kind !== "live_viewers") {
    const per = (v: number) => money((amount / v) * 1000);
    // More views make each one cheaper, so the high end of views gives the low cost.
    const lowViews = views.low && views.low > 0 ? views.low : views.typical;
    const highViews = views.high ?? views.typical;
    costPer1000 = { amountUsd: amount, fromOffer: offered !== null, lowUsd: per(highViews), highUsd: per(lowViews) };
  }

  return { platform: kit?.platform ?? null, views, price, offerPosition, costPer1000 };
}
