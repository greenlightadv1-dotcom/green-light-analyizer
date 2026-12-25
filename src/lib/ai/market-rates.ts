import type { CountryShare } from "@/lib/types/database";

/**
 * The market rate table behind every rule-based price (owner request,
 * 2026-12-20: "build the pricing table from real market data").
 *
 * Replaces the hand-written placeholder CPMs that used to live in
 * heuristic.ts. Every number below comes from a published source that was
 * opened and read on 2026-12-20; where a number is our own estimate from
 * neighbouring data, the comment says so. The readable version of this table,
 * with each source link, is the Claude Doc "Green Light market rate table"
 * (linked from the PR that added this file).
 *
 * Sources, by short name:
 *   [KOLECT]  Kolect, "Influencer marketing statistics 2026", Oct 2026.
 *             Real fees from 120K+ agreed creator collaborations, Aug 2025 to
 *             Oct 2026, mostly US and European creators. Medians.
 *             https://www.kolect.ai/reports/creator-marketing-benchmarks-2026
 *   [SRADAR]  SponsorRadar, YouTube sponsorship rates by niche, reviewed
 *             Jul 2026. CPM ranges per niche for an integration, set against
 *             view counts of sponsored videos it tracks. Editorial ranges,
 *             "not confirmed deal figures".
 *             https://sponsorradar.com/sponsorship-rates/gaming (and siblings)
 *   [SFORGE]  Streamforge, Creator Rate Benchmark, snapshot of 2 Jul 2026.
 *             A rate model by format, industry and audience country, ±15% to
 *             ±40% depending on evidence.
 *             https://streamforge.com/tools/creator-rate-benchmark
 *   [SCRAFT]  SponsorCraft (Variant International), "How much to charge for a
 *             YouTube sponsorship", Dec 2026. A calculator's worked example.
 *             https://variant-intl.com/blog/how-much-to-charge-youtube-sponsorship.html
 *   [MCUBE]   Mediacube, "Average YouTube CPM in 2026", Sep 2026. YouTube ad
 *             (AdSense) CPM by country. Ad CPM, not sponsorship prices: used
 *             only to place countries relative to each other.
 *             https://mediacube.io/en/blog/youtube-cpm
 *   [STARNG]  StarNgage, "Egypt influencer rates by tier", Jun 2026. A rate
 *             guide in EGP; no method stated.
 *             https://starngage.com/plus/en-us/blog/egypt-influencer-rates-by-tier-nano-to-mega-pricing-guide
 *
 * The price is:
 *   views / 1000 × NICHE_CPM_USD × deliverable × platform × region × size tier
 * times engagement against the platform's normal level, and never below the
 * lowest real-deal fee for a creator with that many followers (the follower
 * floor, statsPrice() at the end of this file). statsPrice() is the one
 * function every engine prices from (owner request, 2026-12-21: a fixed basis,
 * the same everywhere, fair rather than inflated or low). The engines then
 * apply their own Green Light rules on top (the sponsor's target countries,
 * scope). Those rules are not market data and are labelled as such.
 *
 * Pure — unit-tested in market-rates.test.ts.
 */

// --- niche -------------------------------------------------------------------

/**
 * USD per 1,000 average views for ONE INTEGRATION (a 30–90 second segment in a
 * regular video) with a United States audience. Each value is the median of
 * the sources that cover the niche: the midpoint of [SRADAR]'s range, the
 * midpoint of [SFORGE]'s US YouTube-video range, and [KOLECT]'s median fee per
 * 1,000 average views. Where only two exist, their average.
 *
 *   niche          SRADAR     SFORGE     KOLECT   → value
 *   finance        $40–80     $24–58     $36.53   → 41
 *   business       $40–80     $24–58     $31.89   → 41
 *   tech           $30–60     $24–58     $26.41   → 41
 *   education      $20–40     $17–40     $24.17   → 28.5
 *   fitness        $25–45     $10–25     $27.69   → 27.7 (health & fitness)
 *   food           $18–35     $14–34        –     → 25.3
 *   beauty         $20–40     $18–31     $20.47   → 24.5 (SRADAR is beauty & fashion)
 *   travel         $20–40     $14–35     $24.35   → 24.5
 *   lifestyle      $15–30        –       $17.91   → 20.2
 *   gaming         $10–25     $10–25     $25.93   → 17.5
 *   entertainment  $10–20     $13–23     $12.04   → 15
 *   music          $8–18      $5.50–13      –     → 11.1
 *
 * esports has no source of its own and uses gaming's value (estimate).
 */
export const NICHE_CPM_USD: Record<string, number> = {
  finance: 41,
  business: 41,
  tech: 41,
  education: 28.5,
  fitness: 27.7,
  food: 25.3,
  beauty: 24.5,
  travel: 24.5,
  lifestyle: 20.2,
  gaming: 17.5,
  esports: 17.5,
  entertainment: 15,
  music: 11.1,
};

/** Unknown or "other" category: the median of the niche values above. */
export const DEFAULT_NICHE_CPM_USD = 24.5;

export function nicheCpmUsd(category: string | null | undefined): number {
  return NICHE_CPM_USD[category?.trim().toLowerCase() ?? ""] ?? DEFAULT_NICHE_CPM_USD;
}

// --- deliverable -------------------------------------------------------------

/**
 * What each deliverable is worth against one integration (= 1).
 *
 * - video_dedicated 1.75: [SCRAFT] prices a dedicated video at $1,367 against
 *   $781 for a 60-second integration on the same channel (1.75×); its
 *   ratecard.live guide puts dedicated at 1.5–2× an integration.
 * - post 0.9: [SFORGE] prices, per 1,000 views, an Instagram post at 1.2×, a
 *   Reel at 1.0×, a TikTok video at 0.8× and an X post at 0.42× a YouTube
 *   video; 0.9 is the median of those four. It assumes the post reaches the
 *   creator's usual average views.
 * - story_share 0.6: [SFORGE] Instagram Story against a YouTube video, per
 *   1,000 views ($6.30–15 against $10–25 for gaming in the US).
 * - live_mention 0.75: the closest published figure is [SCRAFT]'s 30-second
 *   spoken mention, $586 against $781 for an integration. Live streams are
 *   priced per average viewer per hour in [SFORGE]; that is in the readable
 *   table but not used here yet.
 * - other 1: no fixed meaning, so the most common deliverable, an integration.
 */
export const TYPE_MULTIPLIER: Record<string, number> = {
  video_dedicated: 1.75,
  integration: 1,
  post: 0.9,
  story_share: 0.6,
  live_mention: 0.75,
  other: 1,
};
export const DEFAULT_TYPE_MULTIPLIER = 1;

export function typeMultiplier(type: string | null | undefined): number {
  return TYPE_MULTIPLIER[type ?? ""] ?? DEFAULT_TYPE_MULTIPLIER;
}

/**
 * A "post" on YouTube is a Short. [SFORGE] prices a sponsored Short at about a
 * third of a regular YouTube video per 1,000 views ($3.40–8 against $10–25,
 * gaming, US): 5.70 / 17.5 = 0.33.
 */
export const YOUTUBE_SHORT_MULTIPLIER = 0.33;

/** The deliverable multiplier on one platform: TYPE_MULTIPLIER, except a YouTube post is a Short. */
export function deliverableMultiplier(platform: string | null | undefined, type: string | null | undefined): number {
  if (platform === "youtube" && type === "post") return YOUTUBE_SHORT_MULTIPLIER;
  return typeMultiplier(type);
}

/**
 * What one view is worth on a platform against the niche table above, which is
 * built from YouTube sponsorship prices. [KOLECT]'s real deals put a TikTok
 * view at $6.73 per 1,000 against $15.46 across all platforms: 6.73 / 15.46 =
 * 0.44. Instagram ($17.96) is close to the all-platform level and keeps 1;
 * [SFORGE] also prices an Instagram post at or above a YouTube video. Twitch,
 * Kick, X and Facebook have no deal figure of their own and keep 1 (the post
 * multiplier above already carries [SFORGE]'s X figure).
 */
export const PLATFORM_VIEW_FACTOR: Record<string, number> = {
  tiktok: 0.44,
};

export function platformViewFactor(platform: string | null | undefined): number {
  return PLATFORM_VIEW_FACTOR[platform ?? ""] ?? 1;
}

// --- audience region -----------------------------------------------------------

export type RegionId =
  | "us"
  | "canada"
  | "uk_ie"
  | "west_north_europe"
  | "south_europe"
  | "east_europe"
  | "australia_nz"
  | "east_asia"
  | "southeast_asia"
  | "south_asia"
  | "latin_america"
  | "gulf"
  | "mena_other"
  | "turkey"
  | "africa"
  | "rest_of_world";

/**
 * What 1,000 views from an audience in each region are worth against 1,000 US
 * views (= 1).
 *
 * Measured, from [KOLECT]'s median fee per 1,000 average views by creator
 * region (US $27.45): Canada $32.69, UK & Ireland $26.94, Western & Northern
 * Europe $23.87, Southern Europe $18.51, East Asia $17.78, Southeast Asia
 * $22.94, Latin America $7.57, Middle East + North Africa + Türkiye $9.01.
 *
 * Estimated, where [KOLECT] has no row: the geometric mean of [SFORGE]'s
 * country ratio (sponsorship model) and [MCUBE]'s ad-CPM ratio. That rule
 * gives Latin America 0.34 against [KOLECT]'s measured 0.28, so it lands near
 * real deals where both can be compared.
 *   - Gulf 0.5: [SFORGE] UAE 0.63 × [MCUBE] UAE/Saudi 0.42.
 *   - Australia/NZ 0.77: [SFORGE] 0.78 × [MCUBE] 0.76.
 *   - Eastern Europe 0.43: [SFORGE] Poland 0.72 × [MCUBE] Poland/Czechia 0.26.
 *   - South Asia 0.22: [SFORGE] India 0.48 × [MCUBE] India 0.10.
 *   - Türkiye 0.3: the rule gives 0.23, [KOLECT]'s region with Türkiye in it
 *     is 0.33; between the two.
 *   - Egypt and the rest of the Middle East and North Africa 0.3: [KOLECT]'s
 *     region is 0.33 with the Gulf in it, so the rest sits a little below.
 *     [STARNG] puts an Egyptian micro creator's Instagram post at $50–240,
 *     about a third of [KOLECT]'s US median of $400 for the same tier.
 *   - Africa 0.27 (thin): [SFORGE] Nigeria 0.67 and South Africa 0.75, cut by
 *     the 0.39 that separates [SFORGE] from [KOLECT] in Latin America.
 *   - Rest of world 0.3 (no source): the level of the other emerging regions.
 */
export const REGION_MULTIPLIER: Record<RegionId, number> = {
  us: 1,
  canada: 1.19,
  uk_ie: 0.98,
  west_north_europe: 0.87,
  south_europe: 0.67,
  east_europe: 0.43,
  australia_nz: 0.77,
  east_asia: 0.65,
  southeast_asia: 0.84,
  south_asia: 0.22,
  latin_america: 0.28,
  gulf: 0.5,
  mena_other: 0.3,
  turkey: 0.3,
  africa: 0.27,
  rest_of_world: 0.3,
};

const COUNTRY_REGION: Record<string, RegionId> = {};
function assign(region: RegionId, codes: string): void {
  for (const code of codes.split(" ")) COUNTRY_REGION[code] = region;
}
assign("us", "US PR GU VI");
assign("canada", "CA");
assign("uk_ie", "GB UK IE");
assign("west_north_europe", "DE FR NL BE LU AT CH LI SE NO DK FI IS");
assign("south_europe", "IT ES PT GR MT CY SM AD MC");
assign("east_europe", "PL CZ SK HU RO BG HR SI RS BA ME MK AL EE LV LT UA MD BY");
assign("australia_nz", "AU NZ");
assign("east_asia", "JP KR CN TW HK MO MN");
assign("southeast_asia", "SG MY TH ID PH VN KH LA MM BN TL");
assign("south_asia", "IN PK BD LK NP BT MV AF");
assign(
  "latin_america",
  "MX BR AR CO CL PE VE EC BO PY UY CR PA GT HN SV NI CU DO HT JM TT BS BB BZ GY SR",
);
assign("gulf", "SA AE KW QA BH OM");
assign("mena_other", "EG MA DZ TN LY SD JO LB IQ SY PS YE IR IL MR");
assign("turkey", "TR");
assign(
  "africa",
  "NG ZA KE GH ET TZ UG RW CI SN CM AO MZ ZM ZW BW NA MW MG MU CD CG GA BJ TG BF ML NE TD SO SS ER DJ GM GN SL LR GW CV ST SC KM LS SZ",
);

export function regionOf(country: string): RegionId {
  return COUNTRY_REGION[country.trim().toUpperCase()] ?? "rest_of_world";
}

/** [KOLECT]'s Middle East, North Africa & Türkiye row: $9.01 against $27.45. */
export const ARABIC_AUDIENCE_MULTIPLIER = 0.33;
/**
 * No audience geography and no Arabic language: the median of [KOLECT]'s nine
 * region rows ($22.94 against $27.45). Leans toward richer markets, because
 * [KOLECT]'s creators do; shown as an assumption wherever it is used.
 */
export const UNKNOWN_AUDIENCE_MULTIPLIER = 0.84;

export type RegionFactor = {
  multiplier: number;
  basis: "audience" | "language" | "unknown";
};

/**
 * The audience's worth against a US audience, weighted by each country's share.
 * Shares that do not add up to 100 are scaled to the part that is listed.
 */
export function regionFactor(
  countries: CountryShare[] | null | undefined,
  contentLanguage?: string | null,
): RegionFactor {
  const listed = (countries ?? []).filter((c) => c && typeof c.pct === "number" && c.pct > 0);
  const total = listed.reduce((sum, c) => sum + c.pct, 0);
  if (total > 0) {
    const weighted = listed.reduce((sum, c) => sum + c.pct * REGION_MULTIPLIER[regionOf(c.country)], 0);
    return { multiplier: Math.round((weighted / total) * 1000) / 1000, basis: "audience" };
  }
  if (contentLanguage?.trim().toLowerCase().startsWith("ar")) {
    return { multiplier: ARABIC_AUDIENCE_MULTIPLIER, basis: "language" };
  }
  return { multiplier: UNKNOWN_AUDIENCE_MULTIPLIER, basis: "unknown" };
}

// --- creator size ------------------------------------------------------------

export type SizeTier = "nano" | "micro" | "mid" | "macro" | "mega";

/**
 * Smaller creators cost more per view. [KOLECT]'s median YouTube fee per 1,000
 * average views: nano $105.01, micro $47.40, mid $39.02, macro $33.33, mega
 * $31.32. Against mid (= 1): 2.69, 1.21, 1, 0.85, 0.80.
 *
 * [KOLECT] sorts creators by followers; we have average views, so the follower
 * bands are turned into view bands with [KOLECT]'s YouTube views per follower
 * (19.2% for micro, 9.7% for mid, 4.6% for mega): under 2,000 views is nano,
 * under 15,000 micro, under 35,000 mid, under 45,000 macro, the rest mega.
 */
export const SIZE_TIERS: { tier: SizeTier; maxViews: number; multiplier: number }[] = [
  { tier: "nano", maxViews: 2_000, multiplier: 2.69 },
  { tier: "micro", maxViews: 15_000, multiplier: 1.21 },
  { tier: "mid", maxViews: 35_000, multiplier: 1 },
  { tier: "macro", maxViews: 45_000, multiplier: 0.85 },
  { tier: "mega", maxViews: Infinity, multiplier: 0.8 },
];

export function sizeTier(avgViews: number): { tier: SizeTier; multiplier: number } {
  const row = SIZE_TIERS.find((t) => avgViews < t.maxViews) ?? SIZE_TIERS[SIZE_TIERS.length - 1];
  return { tier: row.tier, multiplier: row.multiplier };
}

// --- the market price ----------------------------------------------------------

export type MarketRate = {
  /** USD for one deliverable, before Green Light's own rules. Unrounded. */
  usd: number;
  nicheCpmUsd: number;
  typeMultiplier: number;
  /** PLATFORM_VIEW_FACTOR for the platform; 1 when none was given. */
  platformFactor: number;
  region: RegionFactor;
  tier: SizeTier;
  tierMultiplier: number;
};

/**
 * What the market pays for one deliverable from a creator with these average
 * views, before engagement, target-country overlap or scope. null without
 * views: no reach, no market price.
 */
export function marketRate(input: {
  avgViews: number | null | undefined;
  category: string | null | undefined;
  sponsorshipType: string | null | undefined;
  audienceCountries?: CountryShare[] | null;
  contentLanguage?: string | null;
  /** The platform the deliverable runs on (a YouTube post is a Short; a TikTok view is cheaper). */
  platform?: string | null;
}): MarketRate | null {
  const views = Number(input.avgViews ?? 0);
  if (!Number.isFinite(views) || views <= 0) return null;
  const cpm = nicheCpmUsd(input.category);
  const typeMult = deliverableMultiplier(input.platform, input.sponsorshipType);
  const platformFactor = platformViewFactor(input.platform);
  const region = regionFactor(input.audienceCountries, input.contentLanguage);
  const { tier, multiplier: tierMult } = sizeTier(views);
  return {
    usd: (views / 1000) * cpm * typeMult * platformFactor * region.multiplier * tierMult,
    nicheCpmUsd: cpm,
    typeMultiplier: typeMult,
    platformFactor,
    region,
    tier,
    tierMultiplier: tierMult,
  };
}

/**
 * The normal engagement rate on each platform, so a creator is compared with
 * their own platform. TikTok 7.83% and Instagram 2.83% are [KOLECT]'s median
 * engagements per view. Everything else keeps 4%, the level Green Light's rule
 * has always treated as healthy (§7.1).
 */
export const NORMAL_ENGAGEMENT_PCT: Record<string, number> = {
  tiktok: 7.83,
  instagram: 2.83,
};
export const DEFAULT_NORMAL_ENGAGEMENT_PCT = 4;

/**
 * Green Light's engagement rule (§7.1), shared by every engine. Not market
 * data. Engagement against the platform's normal level, held between 0.6 and
 * 1.6. Unknown engagement counts as normal (1): missing data is not evidence.
 */
export function engagementMultiplier(engagementRate: number | null | undefined, platform?: string | null): number {
  if (typeof engagementRate !== "number" || !Number.isFinite(engagementRate)) return 1;
  const normal = NORMAL_ENGAGEMENT_PCT[platform ?? ""] ?? DEFAULT_NORMAL_ENGAGEMENT_PCT;
  return Math.min(Math.max(engagementRate / normal, 0.6), 1.6);
}

// --- the follower floor ---------------------------------------------------------

/**
 * The lowest real-deal fee for a creator of this size: [KOLECT]'s 25th
 * percentile agreed fee per collaboration, USD, by platform and follower tier
 * (nano under 10K, micro to 100K, mid to 500K, macro to 1M, mega above).
 * Mostly US and European creators, so it is scaled by the same niche, region
 * and deliverable factors as the views price. Platforms with no column of
 * their own use "all".
 */
export const FOLLOWER_FLOOR_FEE_USD: Record<string, readonly [number, number, number, number, number]> = {
  tiktok: [50, 175, 300, 375, 500],
  instagram: [168, 250, 400, 512, 750],
  youtube: [150, 300, 488, 633, 1175],
  all: [125, 250, 400, 450, 738],
};

const FOLLOWER_BANDS = [10_000, 100_000, 500_000, 1_000_000] as const;

export function followerTierIndex(followers: number): number {
  const i = FOLLOWER_BANDS.findIndex((band) => followers < band);
  return i === -1 ? FOLLOWER_BANDS.length : i;
}

/** The follower floor for one deliverable, USD, unrounded. null without a follower count. */
export function followerFloorUsd(input: {
  followers: number | null | undefined;
  platform?: string | null;
  category: string | null | undefined;
  sponsorshipType: string | null | undefined;
  audienceCountries?: CountryShare[] | null;
  contentLanguage?: string | null;
}): number | null {
  const followers = Number(input.followers ?? 0);
  if (!Number.isFinite(followers) || followers <= 0) return null;
  const fees = FOLLOWER_FLOOR_FEE_USD[input.platform ?? ""] ?? FOLLOWER_FLOOR_FEE_USD.all;
  const fee = fees[followerTierIndex(followers)];
  return (
    fee *
    (nicheCpmUsd(input.category) / DEFAULT_NICHE_CPM_USD) *
    regionFactor(input.audienceCountries, input.contentLanguage).multiplier *
    deliverableMultiplier(input.platform, input.sponsorshipType)
  );
}

// --- live streams ------------------------------------------------------------------

/**
 * A live sponsorship is priced on average concurrent viewers, not views.
 * [SFORGE] prices it per average viewer per hour of a two-hour stream, for
 * gaming with a US audience: Twitch $0.53–1.30, YouTube Live $0.42–1.00. The
 * values are the midpoints. Kick has no figure of its own and uses Twitch's
 * (estimate). Scaled to other niches by the niche table against gaming.
 */
export const LIVE_USD_PER_VIEWER_HOUR: Record<string, number> = {
  twitch: 0.915,
  kick: 0.915,
  youtube: 0.71,
};
export const LIVE_STREAM_HOURS = 2;
const GAMING_CPM_USD = 17.5;

/**
 * What a sponsored live segment is worth from average live viewers, USD,
 * unrounded. null on a platform with no live rate or without viewers.
 */
export function liveRateUsd(input: {
  platform?: string | null;
  avgCcv: number | null | undefined;
  category: string | null | undefined;
  audienceCountries?: CountryShare[] | null;
  contentLanguage?: string | null;
}): number | null {
  const rate = LIVE_USD_PER_VIEWER_HOUR[input.platform ?? ""];
  const ccv = Number(input.avgCcv ?? 0);
  if (!rate || !Number.isFinite(ccv) || ccv <= 0) return null;
  return (
    ccv *
    rate *
    LIVE_STREAM_HOURS *
    (nicheCpmUsd(input.category) / GAMING_CPM_USD) *
    regionFactor(input.audienceCountries, input.contentLanguage).multiplier
  );
}

// --- the stats price: the one fixed basis ------------------------------------------

/** The rounding every engine uses: nearest $10, never under $25. */
export function roundPrice(usd: number): number {
  return Math.max(Math.round(usd / 10) * 10, 25);
}

export type StatsPrice = {
  /** The price, rounded. */
  usd: number;
  /** Views × the market table × engagement, unrounded; null without views. */
  viewsUsd: number | null;
  /** The follower floor, unrounded; null without followers. */
  floorUsd: number | null;
  /** Which set the price: views, average live viewers, or the follower floor. */
  basis: "views" | "live" | "followers";
  /** The market table's breakdown, when there are views. */
  market: MarketRate | null;
  engagementMultiplier: number;
};

/**
 * The price the stats give for one deliverable: the views price (what the
 * market pays for this reach), never below the follower floor (what real deals
 * pay a creator with this audience at the least). The same inputs always give
 * the same price. null when there are neither views nor followers.
 *
 * Every engine prices from this: the rule-based evaluation, the AI evaluation
 * (the model rates risk but does not set the number), the Deal Room's
 * suggested rate and the rate card's stats price.
 */
export function statsPrice(input: {
  platform?: string | null;
  avgViews: number | null | undefined;
  followers?: number | null;
  category: string | null | undefined;
  sponsorshipType: string | null | undefined;
  audienceCountries?: CountryShare[] | null;
  contentLanguage?: string | null;
  engagementRate?: number | null;
  /** Average live viewers; a live mention on Twitch, Kick or YouTube is priced on them. */
  avgCcv?: number | null;
}): StatsPrice | null {
  const live =
    input.sponsorshipType === "live_mention"
      ? liveRateUsd({ ...input, avgCcv: input.avgCcv ?? null })
      : null;
  const market = live === null ? marketRate(input) : null;
  const eng = engagementMultiplier(input.engagementRate ?? null, input.platform);
  const viewsUsd = live !== null ? live : market ? market.usd * eng : null;
  const floorUsd = followerFloorUsd({ ...input, followers: input.followers });
  if (viewsUsd === null && floorUsd === null) return null;
  const useFloor = viewsUsd === null || (floorUsd !== null && floorUsd > viewsUsd);
  const raw = useFloor ? (floorUsd as number) : viewsUsd;
  return {
    usd: roundPrice(raw),
    viewsUsd,
    floorUsd,
    basis: useFloor ? "followers" : live !== null ? "live" : "views",
    market,
    engagementMultiplier: live !== null ? 1 : eng,
  };
}

// --- which numbers a kit is priced on -------------------------------------------------

/** Synced counts older than this are not used for pricing (the same 30 days as YouTube data). */
export const SYNCED_STATS_FRESH_MS = 30 * 86_400_000;

export type PricingKit = {
  platform?: string | null;
  avg_views?: number | null;
  subscriber_count?: number | null;
  public_follower_count?: number | null;
  recent_median_views?: number | null;
  stats_synced_at?: string | null;
  youtube_stats_synced_at?: string | null;
  public_follower_count_at?: string | null;
  /** 0053: followers as the creator typed them, for a platform with no fresh synced count. */
  declared_follower_count?: number | null;
  /** 0058: median views of the newest YouTube Shorts, synced with the other stats. */
  shorts_median_views?: number | null;
};

/** A YouTube "post" is a Short (deliverableMultiplier). */
export function isYoutubeShort(platform: string | null | undefined, sponsorshipType: string | null | undefined): boolean {
  return platform === "youtube" && sponsorshipType === "post";
}

/**
 * The reach and audience size a kit is priced on. The platform's own numbers
 * come first when a daily sync is fresh: on YouTube the sync already writes
 * avg_views; on Twitch, Kick and TikTok it writes recent_median_views beside
 * the creator's typed avg_views, which is used only when there is no fresh
 * synced figure. Followers are the synced subscriber/follower count, or Kick's
 * public follower count, each only while its sync is fresh; without either,
 * the follower count the creator typed (0053).
 */
export function pricingReach(
  kit: PricingKit | null | undefined,
  now: Date = new Date(),
  /**
   * The deliverable being priced. A YouTube Short (a "post") is priced on the
   * channel's Shorts reach when a fresh sync has one (v0.0.1, 0058); every
   * other deliverable, and a Short without that figure, keeps the reach below.
   */
  sponsorshipType?: string | null,
): {
  avgViews: number | null;
  followers: number | null;
  viewsSource: "synced" | "typed" | "none";
  followersSource: "synced" | "typed" | "none";
  /**
   * What the views are: "shorts" when a Short is priced on Shorts views,
   * "all" otherwise. For a Short priced on "all" the reach is every recent
   * upload's, so the price is a fallback and is labelled as one.
   */
  viewsKind: "shorts" | "all";
} {
  if (!kit) return { avgViews: null, followers: null, viewsSource: "none", followersSource: "none", viewsKind: "all" };
  const clock = kit.platform === "youtube" ? kit.youtube_stats_synced_at : kit.stats_synced_at;
  const syncedAt = clock ? Date.parse(clock) : NaN;
  const fresh = Number.isFinite(syncedAt) && now.getTime() - syncedAt < SYNCED_STATS_FRESH_MS;
  const synced = fresh && kit.recent_median_views && kit.recent_median_views > 0 ? kit.recent_median_views : null;
  const typed = kit.avg_views && kit.avg_views > 0 ? kit.avg_views : null;
  // On YouTube the sync writes avg_views itself, so avg_views is the synced figure.
  const avgViews = kit.platform === "youtube" ? (typed ?? synced) : (synced ?? typed);
  const viewsSource: "synced" | "typed" | "none" =
    avgViews === null ? "none" : kit.platform === "youtube" ? (fresh ? "synced" : "typed") : synced ? "synced" : "typed";
  // Followers count only while their sync is fresh, like the views.
  const publicAt = kit.public_follower_count_at ? Date.parse(kit.public_follower_count_at) : NaN;
  const publicFresh = Number.isFinite(publicAt) && now.getTime() - publicAt < SYNCED_STATS_FRESH_MS;
  const syncedFollowers =
    (fresh && kit.subscriber_count && kit.subscriber_count > 0 ? kit.subscriber_count : null) ??
    (publicFresh && kit.public_follower_count && kit.public_follower_count > 0 ? kit.public_follower_count : null);
  const typedFollowers =
    kit.declared_follower_count && kit.declared_follower_count > 0 ? kit.declared_follower_count : null;
  const followers = syncedFollowers ?? typedFollowers;
  const followersSource: "synced" | "typed" | "none" =
    syncedFollowers !== null ? "synced" : typedFollowers !== null ? "typed" : "none";
  // A Short on its own reach: only the synced Shorts median, and only while
  // the sync is fresh, like every other synced figure.
  const shorts =
    isYoutubeShort(kit.platform, sponsorshipType) && fresh && kit.shorts_median_views && kit.shorts_median_views > 0
      ? kit.shorts_median_views
      : null;
  if (shorts !== null) {
    return { avgViews: shorts, followers, viewsSource: "synced", followersSource, viewsKind: "shorts" };
  }
  return { avgViews, followers, viewsSource, followersSource, viewsKind: "all" };
}
