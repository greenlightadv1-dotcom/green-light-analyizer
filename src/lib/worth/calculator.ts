import type { CountryShare, SponsorshipType } from "@/lib/types/database";
import { fixedPrice } from "../ai/heuristic.ts";
import { NICHE_CPM_USD } from "../ai/market-rates.ts";
import type { EvaluationInput } from "../ai/types.ts";

/**
 * "Know your worth" calculator (owner's release plan, v0.1.0, started early on
 * 2026-12-25). A creator types their numbers and sees a fair price range for
 * each kind of sponsorship on that platform.
 *
 * It adds no formula of its own: every price comes from fixedPrice(), the one
 * function the analyzer, the AI evaluation and the Deal Room price from, so a
 * creator who later analyzes a real offer sees the same number. Pure (no
 * React, no network), so it runs in the browser on the public page and is
 * unit-tested directly (calculator.test.ts). Nothing typed here is sent or
 * stored.
 */

export type WorthPlatform = "youtube" | "tiktok" | "instagram" | "facebook" | "twitch" | "kick";

export const WORTH_PLATFORMS: readonly WorthPlatform[] = ["youtube", "tiktok", "instagram", "facebook", "twitch", "kick"];

/** Live-first platforms are priced on average live viewers, the rest on average views. */
export function isLivePlatform(platform: WorthPlatform): boolean {
  return platform === "twitch" || platform === "kick";
}

/** What a sponsor usually buys on each platform. A YouTube "post" is a Short. */
export const WORTH_DELIVERABLES: Record<WorthPlatform, readonly SponsorshipType[]> = {
  youtube: ["integration", "video_dedicated", "post"],
  tiktok: ["post"],
  instagram: ["post", "story_share"],
  facebook: ["post"],
  twitch: ["live_mention"],
  kick: ["live_mention"],
};

/** The niches the market table knows, then "other" (the table's median). */
export const WORTH_NICHES: readonly string[] = [...Object.keys(NICHE_CPM_USD), "other"];

/**
 * Where most of the audience is. A named region becomes one country standing
 * for it (the market table prices by region, so any country of the region
 * gives the same factor); "arab" means an Arab audience in unknown countries
 * (priced by Arabic-language content); "unsure" is the table's unknown level.
 */
export type WorthAudience =
  | "egypt"
  | "gulf"
  | "arab"
  | "us"
  | "uk"
  | "europe"
  | "canada"
  | "latam"
  | "south_asia"
  | "southeast_asia"
  | "unsure";

export const WORTH_AUDIENCES: readonly WorthAudience[] = [
  "egypt",
  "gulf",
  "arab",
  "us",
  "uk",
  "europe",
  "canada",
  "latam",
  "south_asia",
  "southeast_asia",
  "unsure",
];

const AUDIENCE_COUNTRY: Partial<Record<WorthAudience, string>> = {
  egypt: "EG",
  gulf: "SA",
  us: "US",
  uk: "GB",
  europe: "DE",
  canada: "CA",
  latam: "BR",
  south_asia: "IN",
  southeast_asia: "ID",
};

export type WorthInput = {
  platform: WorthPlatform;
  /** Numbers or the text the creator typed ("12,500"); cleaned by cleanCount. */
  followers: number | string | null;
  /** Average views per video or post; on Twitch and Kick, average live viewers. */
  avgViews: number | string | null;
  /** YouTube only: average views of recent Shorts, when the creator knows it. */
  shortsViews?: number | string | null;
  niche: string;
  audience: WorthAudience;
};

export type WorthPrice = {
  type: SponsorshipType;
  recommendedUsd: number;
  lowUsd: number;
  highUsd: number;
  /** What set the number: the reach (views or live viewers) or the follower floor. */
  basis: "reach" | "followers";
  /** A YouTube Short priced on the channel's usual views because no Shorts figure was given. */
  shortsFallback: boolean;
};

/** A positive whole number, or null for empty, zero or nonsense input. */
export function cleanCount(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(/[,\s٬]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

function audienceFields(audience: WorthAudience): { countries: CountryShare[] | null; language: string | null } {
  const country = AUDIENCE_COUNTRY[audience];
  if (country) return { countries: [{ country, pct: 100 }], language: null };
  if (audience === "arab") return { countries: null, language: "ar" };
  return { countries: null, language: null };
}

/**
 * A fair price range per deliverable, or an empty list when there is nothing
 * to price on (no views and no followers).
 */
export function worthPrices(input: WorthInput): WorthPrice[] {
  const followers = cleanCount(input.followers);
  const reach = cleanCount(input.avgViews);
  const shorts = input.platform === "youtube" ? cleanCount(input.shortsViews) : null;
  if (followers === null && reach === null && shorts === null) return [];

  const live = isLivePlatform(input.platform);
  const { countries, language } = audienceFields(input.audience);
  const category = input.niche === "other" ? null : input.niche;

  const prices: WorthPrice[] = [];
  for (const type of WORTH_DELIVERABLES[input.platform]) {
    const isShort = input.platform === "youtube" && type === "post";
    const avgViews = live ? null : isShort && shorts !== null ? shorts : reach;
    const evaluation: EvaluationInput = {
      platform: input.platform,
      avg_views: avgViews,
      views_kind: isShort && shorts !== null ? "shorts" : "all",
      followers,
      avg_ccv: live ? reach : null,
      engagement_rate: null,
      content_category: category,
      content_language: language,
      // Typed by the creator, so self-reported, exactly as the analyzer treats it.
      declared_top_countries: countries,
      verified_top_countries: null,
      audience_verified: false,
      sponsorship_type: type,
      target_countries: null,
      offer_text: "",
    };
    const price = fixedPrice(evaluation);
    if (!price.stats) continue;
    prices.push({
      type,
      recommendedUsd: price.recommended_price_usd,
      lowUsd: price.price_range_usd.low,
      highUsd: price.price_range_usd.high,
      basis: price.stats.basis === "followers" ? "followers" : "reach",
      shortsFallback: price.shorts === "fallback",
    });
  }
  return prices;
}
