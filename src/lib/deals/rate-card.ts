import type { CountryShare, Platform, SponsorshipType } from "@/lib/types/database";
import { pricingReach, statsPrice } from "../ai/market-rates.ts";
import { isVerifiedGeoFresh } from "../oauth/youtube-freshness.ts";

/**
 * The creator's own price list (rate card), per platform and per deliverable,
 * and how it sits beside the price the stats give (owner request, 2026-12-19).
 *
 * The rule: a company sees both numbers side by side. The price that counts is
 * the creator's own, unless the stats price is higher, in which case the stats
 * price counts. With only one of the two, that one counts.
 *
 * The stats price is market-rates.statsPrice(), the one fixed basis every
 * engine prices from (owner request, 2026-12-21): the views price, never below
 * the follower floor, on the platform's own synced numbers when a daily sync
 * is fresh. The evaluation (heuristic.ts, evaluate.ts) and the Deal Room
 * (negotiation.ts) apply the same rule and the same creator-price rule; this
 * view leaves out only the target-country overlap, because there is no offer
 * and so no target countries yet when a company is browsing.
 *
 * Pure — unit-tested in rate-card.test.ts.
 */

/** The deliverables a creator can price. "other" has no fixed meaning, so no fixed price. */
export const RATE_CARD_TYPES = [
  "video_dedicated",
  "integration",
  "post",
  "story_share",
  "live_mention",
] as const satisfies readonly SponsorshipType[];

export type RateCardType = (typeof RATE_CARD_TYPES)[number];

/** media_kits.rate_card: USD per deliverable, only the ones the creator priced. */
export type RateCard = Partial<Record<RateCardType, number>>;

/** Above this a price is a typo, not a rate. Matches MAX_RECOMMENDED_PRICE_USD. */
export const MAX_RATE_USD = 1_000_000;

/** The form field that carries one price on the Media Kit card. */
export function rateFieldName(type: RateCardType): string {
  return `rate_${type}`;
}

function isRateType(key: string): key is RateCardType {
  return (RATE_CARD_TYPES as readonly string[]).includes(key);
}

function cleanAmount(value: unknown): number | null {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0 || n > MAX_RATE_USD) return null;
  return Math.round(n * 100) / 100;
}

/**
 * Reads a stored rate card. Anything that is not a known deliverable with a
 * positive amount is dropped, so a bad row shows as "not set", never as a price.
 */
export function parseRateCard(raw: unknown): RateCard {
  const card: RateCard = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return card;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isRateType(key)) continue;
    const amount = cleanAmount(value);
    if (amount !== null) card[key] = amount;
  }
  return card;
}

export type RateCardFormResult =
  | { ok: true; value: RateCard }
  | { ok: false; error: string };

/**
 * Reads the price fields from the Media Kit form. An empty field means "no
 * price for this one"; a field that is filled but not a usable amount is an
 * error, so a typo is never saved as a blank.
 */
export function readRateCardForm(get: (name: string) => unknown): RateCardFormResult {
  const value: RateCard = {};
  for (const type of RATE_CARD_TYPES) {
    const raw = get(rateFieldName(type));
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text) continue;
    const amount = /^\d+(\.\d{1,2})?$/.test(text) ? cleanAmount(text) : null;
    if (amount === null) return { ok: false, error: "rateCard.invalidPrice" };
    value[type] = amount;
  }
  return { ok: true, value };
}

/** True when the form carried any price field at all (an older page may not). */
export function formHasRateCard(has: (name: string) => boolean): boolean {
  return RATE_CARD_TYPES.some((type) => has(rateFieldName(type)));
}

export type RateKitStats = {
  /** The platform; a kit without one is priced on the general table. */
  platform?: string | null;
  avg_views: number | null;
  /** The daily-synced numbers, used first when fresh (market-rates.pricingReach). */
  subscriber_count?: number | null;
  public_follower_count?: number | null;
  recent_median_views?: number | null;
  stats_synced_at?: string | null;
  youtube_stats_synced_at?: string | null;
  public_follower_count_at?: string | null;
  /** 0053: followers as the creator typed them. */
  declared_follower_count?: number | null;
  /** 0058: median views of the newest YouTube Shorts, for a Short's price. */
  shorts_median_views?: number | null;
  /** Average live viewers, for a live mention on Twitch, Kick or YouTube. */
  avg_ccv?: number | null;
  engagement_rate: number | string | null;
  content_category: string | null;
  /** The audience's countries and language, for the region factor. A kit without them is priced as an unknown audience. */
  declared_top_countries?: CountryShare[] | null;
  verified_top_countries?: CountryShare[] | null;
  audience_verified?: boolean | null;
  verified_geo_synced_at?: string | null;
  content_language?: string | null;
};

/**
 * What the stats say one deliverable is worth on one platform, USD.
 * null when there is no reach on file: no reach, no stats price.
 */
export function statsPriceUsd(kit: RateKitStats, type: RateCardType, now: Date = new Date()): number | null {
  // A YouTube Short is priced on the channel's Shorts reach when it has one (v0.0.1).
  const reach = pricingReach(kit, now, type);
  const engagementRaw = kit.engagement_rate === null || kit.engagement_rate === "" ? NaN : Number(kit.engagement_rate);
  const price = statsPrice({
    platform: kit.platform ?? null,
    avgViews: reach.avgViews,
    followers: reach.followers,
    category: kit.content_category,
    sponsorshipType: type,
    audienceCountries:
      isVerifiedGeoFresh(kit, now) && kit.verified_top_countries?.length ? kit.verified_top_countries : kit.declared_top_countries,
    contentLanguage: kit.content_language,
    engagementRate: Number.isFinite(engagementRaw) ? engagementRaw : null,
    avgCcv: kit.avg_ccv ?? null,
  });
  return price ? price.usd : null;
}

/** Above this a typed follower count is a typo. Matches 0053's check. */
export const MAX_FOLLOWERS = 2_000_000_000;

export type FollowerFormResult = { ok: true; value: number | null } | { ok: false; error: string };

/** Reads the typed follower count from the Media Kit form: blank is "not set", anything else a whole number. */
export function readFollowerForm(raw: unknown): FollowerFormResult {
  const text = typeof raw === "string" ? raw.trim().replace(/[,\s]/g, "") : "";
  if (!text) return { ok: true, value: null };
  if (!/^\d+$/.test(text)) return { ok: false, error: "rateCard.invalidFollowers" };
  const n = Number(text);
  if (!Number.isSafeInteger(n) || n > MAX_FOLLOWERS) return { ok: false, error: "rateCard.invalidFollowers" };
  return { ok: true, value: n };
}

/** The creator's own price for one deliverable, from a stored rate card; null when they set none. */
export function creatorRateFor(rawCard: unknown, type: string | null | undefined): number | null {
  if (!type || !isRateType(type)) return null;
  return parseRateCard(rawCard)[type] ?? null;
}

/**
 * The pricing fields of an evaluation, from the kit it is priced on: the
 * reach (synced first), the follower count and the creator's own price for
 * this deliverable. Shared by every place that builds an evaluation, so the
 * analyzer, a company's preview and an emailed offer price the same way.
 */
export function kitPricingFields(
  kit: (RateKitStats & { rate_card?: unknown }) | null | undefined,
  sponsorshipType: string,
  now: Date = new Date(),
): {
  platform: string | null;
  avg_views: number | null;
  followers: number | null;
  creator_rate_usd: number | null;
  views_kind: "shorts" | "all";
  views_source: "synced" | "typed" | "none";
  followers_source: "synced" | "typed" | "none";
} {
  const reach = pricingReach(kit, now, sponsorshipType);
  return {
    platform: kit?.platform ?? null,
    avg_views: reach.avgViews,
    views_kind: reach.viewsKind,
    // Where the numbers came from, for "G shows the calculation" (v0.1.2). Not used in pricing.
    views_source: reach.viewsSource,
    followers_source: reach.followersSource,
    followers: reach.followers,
    creator_rate_usd: creatorRateFor(kit?.rate_card, sponsorshipType),
  };
}

export type PriceBasis = "creator" | "stats";

export type RatePrice = {
  creatorUsd: number | null;
  statsUsd: number | null;
  /** The price that counts. */
  priceUsd: number;
  basis: PriceBasis;
};

/**
 * The owner's rule: the creator's price counts unless the stats price is
 * higher. null when neither exists.
 */
export function resolvePrice(creatorUsd: number | null, statsUsd: number | null): RatePrice | null {
  if (creatorUsd === null && statsUsd === null) return null;
  if (creatorUsd === null) return { creatorUsd, statsUsd, priceUsd: statsUsd as number, basis: "stats" };
  if (statsUsd === null || statsUsd <= creatorUsd) {
    return { creatorUsd, statsUsd, priceUsd: creatorUsd, basis: "creator" };
  }
  return { creatorUsd, statsUsd, priceUsd: statsUsd, basis: "stats" };
}

export type RateCardKit = RateKitStats & {
  platform: Platform | string;
  rate_card: unknown;
};

export type RateRow = RatePrice & { platform: string; type: RateCardType };

/**
 * Every platform × deliverable that has at least one price, for the company's
 * view. Platforms keep the order they come in; deliverables follow
 * RATE_CARD_TYPES.
 */
export function buildRateTable(kits: RateCardKit[]): RateRow[] {
  const rows: RateRow[] = [];
  for (const kit of kits) {
    const card = parseRateCard(kit.rate_card);
    for (const type of RATE_CARD_TYPES) {
      const price = resolvePrice(card[type] ?? null, statsPriceUsd(kit, type));
      if (price) rows.push({ platform: String(kit.platform), type, ...price });
    }
  }
  return rows;
}
