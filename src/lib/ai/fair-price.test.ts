import { strict as assert } from "node:assert";
import { test } from "node:test";

import { fixedPrice } from "./heuristic.ts";
import {
  PLATFORM_VIEW_FACTOR,
  YOUTUBE_SHORT_MULTIPLIER,
  deliverableMultiplier,
  engagementMultiplier,
  followerFloorUsd,
  followerTierIndex,
  marketRate,
  pricingReach,
  statsPrice,
} from "./market-rates.ts";
import type { EvaluationInput } from "./types.ts";
import { statsPriceUsd } from "../deals/rate-card.ts";

/**
 * The fixed, fair pricing basis (owner request, 2026-12-21): one function every
 * engine prices from, checked against a real channel (Bepo FF, stats read
 * 2026-12-21) and against the market ranges in the PR.
 */

const NOW = new Date("2026-12-21T12:00:00.000Z");
const FRESH = "2026-12-21T03:17:00.000Z";
const STALE = "2026-11-01T03:17:00.000Z";

test("a YouTube post is a Short at a third of a regular video; elsewhere a post keeps its multiplier", () => {
  assert.equal(deliverableMultiplier("youtube", "post"), YOUTUBE_SHORT_MULTIPLIER);
  assert.equal(deliverableMultiplier("tiktok", "post"), 0.9);
  assert.equal(deliverableMultiplier("youtube", "integration"), 1);
  assert.equal(deliverableMultiplier(null, "post"), 0.9);
});

test("a TikTok view is worth less than a YouTube view; no platform means the general table", () => {
  const args = { avgViews: 100_000, category: "gaming", sponsorshipType: "post", audienceCountries: [{ country: "US", pct: 100 }] };
  const yt = marketRate({ ...args, platform: "instagram" })!;
  const tt = marketRate({ ...args, platform: "tiktok" })!;
  assert.equal(tt.platformFactor, PLATFORM_VIEW_FACTOR.tiktok);
  assert.ok(Math.abs(tt.usd / yt.usd - 0.44) < 1e-9);
  assert.equal(marketRate(args)!.platformFactor, 1);
});

test("engagement is compared with the platform's normal level, and unknown counts as normal", () => {
  assert.equal(engagementMultiplier(null), 1);
  assert.equal(engagementMultiplier(4), 1);
  assert.equal(engagementMultiplier(7.83, "tiktok"), 1, "a median TikTok creator is normal, not a bonus");
  assert.equal(engagementMultiplier(8, "youtube"), 1.6);
  assert.equal(engagementMultiplier(0.5, "tiktok"), 0.6);
});

test("follower floor: Kolect's 25th-percentile fee by platform and tier, scaled like the views price", () => {
  assert.deepEqual([9_999, 10_000, 99_999, 100_000, 500_000, 1_000_000].map(followerTierIndex), [0, 1, 1, 2, 3, 4]);
  // 500K YouTube subscribers (macro, $633) × gaming 17.5/24.5 × Egypt 0.3 × integration 1 = 135.6
  const floor = followerFloorUsd({
    followers: 500_000,
    platform: "youtube",
    category: "gaming",
    sponsorshipType: "integration",
    audienceCountries: [{ country: "EG", pct: 100 }],
  })!;
  assert.ok(Math.abs(floor - 135.64) < 0.01);
  // A platform with no column uses the all-platforms one
  assert.ok(followerFloorUsd({ followers: 50_000, platform: "kick", category: null, sponsorshipType: "integration" })! > 0);
  assert.equal(followerFloorUsd({ followers: null, platform: "youtube", category: null, sponsorshipType: "post" }), null);
});

test("statsPrice: the views price, never below the follower floor, the same every time", () => {
  const big = { platform: "youtube", avgViews: 10_000, followers: 500_000, category: "gaming", sponsorshipType: "integration", audienceCountries: [{ country: "EG", pct: 100 }], engagementRate: 4 };
  const a = statsPrice(big)!;
  assert.equal(a.basis, "followers", "10K views on 500K subscribers: the views price ($64) is under the floor ($136)");
  assert.equal(a.usd, 140);
  assert.deepEqual(statsPrice(big), a, "the same inputs always give the same price");
  const views = statsPrice({ ...big, avgViews: 100_000 })!;
  assert.equal(views.basis, "views");
  assert.equal(statsPrice({ ...big, avgViews: null, followers: null }), null);
  // Followers alone still give a price: the audience base counts
  assert.equal(statsPrice({ ...big, avgViews: null })!.basis, "followers");
});

test("pricingReach: the platform's synced numbers first while fresh, the typed ones otherwise", () => {
  // TikTok/Twitch/Kick: the synced median wins over the typed average
  assert.deepEqual(
    pricingReach({ platform: "tiktok", avg_views: 20_000, recent_median_views: 473_000, subscriber_count: 902_000, stats_synced_at: FRESH }, NOW),
    { avgViews: 473_000, followers: 902_000, viewsSource: "synced", followersSource: "synced", viewsKind: "all" },
  );
  // A stale sync falls back to the typed figure and drops the follower count
  assert.deepEqual(
    pricingReach({ platform: "tiktok", avg_views: 20_000, recent_median_views: 473_000, subscriber_count: 902_000, stats_synced_at: STALE }, NOW),
    { avgViews: 20_000, followers: null, viewsSource: "typed", followersSource: "none", viewsKind: "all" },
  );
  // YouTube: the daily sync writes avg_views itself
  assert.deepEqual(
    pricingReach({ platform: "youtube", avg_views: 363_000, subscriber_count: 1_540_000, youtube_stats_synced_at: FRESH }, NOW),
    { avgViews: 363_000, followers: 1_540_000, viewsSource: "synced", followersSource: "synced", viewsKind: "all" },
  );
  // Kick: followers from the public page while fresh
  assert.equal(pricingReach({ platform: "kick", public_follower_count: 344_500, public_follower_count_at: FRESH }, NOW).followers, 344_500);
  assert.deepEqual(pricingReach(null, NOW), { avgViews: null, followers: null, viewsSource: "none", followersSource: "none", viewsKind: "all" });
});

test("Bepo FF (stats read 2026-12-21) prices inside the market ranges", () => {
  const youtube = {
    platform: "youtube",
    avg_views: 363_000,
    subscriber_count: 1_540_000,
    youtube_stats_synced_at: FRESH,
    engagement_rate: 5,
    content_category: "gaming",
    content_language: "ar",
  };
  const tiktok = {
    platform: "tiktok",
    avg_views: null,
    recent_median_views: 473_000,
    subscriber_count: 902_000,
    stats_synced_at: FRESH,
    engagement_rate: 8.5,
    content_category: "gaming",
    content_language: "ar",
  };
  // Integration: views range $960–2,400 (SponsorRadar/Streamforge gaming CPM, Arab audience, mega)
  assert.equal(statsPriceUsd(youtube, "integration", NOW), 2100);
  assert.equal(statsPriceUsd(youtube, "video_dedicated", NOW), 3670);
  // A Short: Streamforge's Short range scaled the same way, $450–1,060 on 500K views
  assert.equal(statsPriceUsd(youtube, "post", NOW), 690);
  // TikTok: was $3,150 on the YouTube table with YouTube's engagement level
  assert.equal(statsPriceUsd(tiktok, "post", NOW), 940);
});

const OFFER: EvaluationInput = {
  platform: "youtube",
  avg_views: 363_000,
  followers: 1_540_000,
  avg_ccv: null,
  engagement_rate: 5,
  content_category: "gaming",
  content_language: "ar",
  declared_top_countries: null,
  verified_top_countries: null,
  audience_verified: false,
  sponsorship_type: "integration",
  target_countries: null,
  offer_text: "We'd like an integration.",
};

test("fixedPrice: with no target countries the offer price equals the rate card's stats price", () => {
  const p = fixedPrice(OFFER);
  assert.equal(p.recommended_price_usd, 2100);
  assert.equal(p.overlap, null);
  assert.equal(p.basis, "stats");
});

test("fixedPrice: the creator's own price counts unless the stats price is higher", () => {
  const higher = fixedPrice({ ...OFFER, creator_rate_usd: 3000 });
  assert.equal(higher.basis, "creator");
  assert.equal(higher.recommended_price_usd, 3000);
  assert.equal(higher.stats_price_usd, 2100);
  const lower = fixedPrice({ ...OFFER, creator_rate_usd: 1000 });
  assert.equal(lower.basis, "stats");
  assert.equal(lower.recommended_price_usd, 2100);
});

test("fixedPrice: audience outside the sponsor's countries still lowers the price", () => {
  const p = fixedPrice({ ...OFFER, declared_top_countries: [{ country: "EG", pct: 100 }], target_countries: ["US"] });
  assert.ok(p.recommended_price_usd < fixedPrice({ ...OFFER, declared_top_countries: [{ country: "EG", pct: 100 }] }).recommended_price_usd);
});

// --- platforms that are not connected yet: priced from what the creator types ---

test("a typed follower count feeds the floor only when there is no fresh synced count", () => {
  const typed = pricingReach({ platform: "instagram", avg_views: 8_000, declared_follower_count: 120_000 }, NOW);
  assert.equal(typed.followers, 120_000);
  assert.equal(typed.followersSource, "typed");
  const synced = pricingReach(
    { platform: "tiktok", subscriber_count: 902_000, stats_synced_at: FRESH, declared_follower_count: 5_000_000 },
    NOW,
  );
  assert.equal(synced.followers, 902_000, "the connected account's count wins over a typed one");
  assert.equal(synced.followersSource, "synced");
  // A stale synced count gives way to the typed one
  assert.equal(
    pricingReach({ platform: "tiktok", subscriber_count: 902_000, stats_synced_at: STALE, declared_follower_count: 900_000 }, NOW).followers,
    900_000,
  );
});

test("a live mention on Twitch, Kick or YouTube is priced on average live viewers", () => {
  // 1,000 viewers × $0.915 × 2 hours × gaming 1 × Arabic audience 0.33 = 603.9 → 600
  const kick = statsPrice({ platform: "kick", avgViews: null, avgCcv: 1_000, category: "gaming", sponsorshipType: "live_mention", contentLanguage: "ar" })!;
  assert.equal(kick.basis, "live");
  assert.equal(kick.usd, 600);
  // Other deliverables on the same channel still use views
  assert.equal(
    statsPrice({ platform: "kick", avgViews: 20_000, avgCcv: 1_000, category: "gaming", sponsorshipType: "integration", contentLanguage: "ar" })!.basis,
    "views",
  );
  // TikTok has no live rate: a live mention there is priced on views as before
  assert.equal(
    statsPrice({ platform: "tiktok", avgViews: 50_000, avgCcv: 1_000, category: "gaming", sponsorshipType: "live_mention", contentLanguage: "ar" })!.basis,
    "views",
  );
  // The follower floor still holds under a small live audience
  const floored = statsPrice({ platform: "kick", avgViews: null, avgCcv: 20, followers: 344_500, category: "gaming", sponsorshipType: "live_mention", contentLanguage: "ar" })!;
  assert.equal(floored.basis, "followers");
});

test("an Instagram creator with only typed numbers gets a price on the same basis", () => {
  const kit = {
    platform: "instagram",
    avg_views: 10_000,
    declared_follower_count: 40_000,
    engagement_rate: 2.83,
    content_category: "beauty",
    declared_top_countries: [{ country: "SA", pct: 100 }],
  };
  // 10K × $24.5 × story 0.6 × Gulf 0.5 × micro 1.21 × engagement normal 1 = 88.9 → 90
  assert.equal(statsPriceUsd(kit, "story_share", NOW), 90);
  // Followers alone still price
  assert.ok(statsPriceUsd({ ...kit, avg_views: null }, "post", NOW)! > 0);
});

test("a YouTube Short is priced on the channel's Shorts views while the sync is fresh (v0.0.1)", () => {
  const kit = {
    platform: "youtube",
    avg_views: 40_000,
    subscriber_count: 300_000,
    youtube_stats_synced_at: FRESH,
    shorts_median_views: 180_000,
  };
  // A Short: the Shorts median, not the recent uploads' median
  assert.deepEqual(pricingReach(kit, NOW, "post"), {
    avgViews: 180_000,
    followers: 300_000,
    viewsSource: "synced",
    followersSource: "synced",
    viewsKind: "shorts",
  });
  // Any other deliverable on the same channel keeps the regular reach
  assert.equal(pricingReach(kit, NOW, "integration").avgViews, 40_000);
  assert.equal(pricingReach(kit, NOW, "integration").viewsKind, "all");
  // A stale sync: no Shorts figure, the fallback is labelled as such
  const stale = pricingReach({ ...kit, youtube_stats_synced_at: STALE }, NOW, "post");
  assert.equal(stale.viewsKind, "all");
  assert.equal(stale.avgViews, 40_000);
  // No Shorts on file (fewer than three): the fallback
  assert.equal(pricingReach({ ...kit, shorts_median_views: null }, NOW, "post").viewsKind, "all");
  // A "post" on another platform is not a Short
  assert.equal(
    pricingReach({ platform: "tiktok", avg_views: 9_000, stats_synced_at: FRESH, shorts_median_views: 180_000 }, NOW, "post").avgViews,
    9_000,
  );
});

test("the Short's price follows the Shorts reach, at the Shorts rate per view (v0.0.1)", () => {
  const kit = {
    platform: "youtube",
    avg_views: 40_000,
    subscriber_count: 300_000,
    youtube_stats_synced_at: FRESH,
    shorts_median_views: 180_000,
    engagement_rate: 4,
    content_category: "gaming",
    content_language: "ar",
  };
  const onShorts = statsPriceUsd(kit, "post", NOW)!;
  const onAll = statsPriceUsd({ ...kit, shorts_median_views: null }, "post", NOW)!;
  // Same channel, Shorts reach four and a half times the videos': a higher price
  assert.ok(onShorts > onAll, `${onShorts} > ${onAll}`);
  // The integration price is untouched by the Shorts figure
  assert.equal(statsPriceUsd(kit, "integration", NOW), statsPriceUsd({ ...kit, shorts_median_views: null }, "integration", NOW));
  // And it is the market table on the Shorts views, at the Shorts multiplier
  const expected = statsPrice({
    platform: "youtube",
    avgViews: 180_000,
    followers: 300_000,
    category: "gaming",
    sponsorshipType: "post",
    contentLanguage: "ar",
    engagementRate: 4,
  })!;
  assert.equal(onShorts, expected.usd);
  assert.equal(expected.market!.typeMultiplier, YOUTUBE_SHORT_MULTIPLIER);
});

test("the price line says which views a Short used (v0.0.1)", async () => {
  const { priceBasisLine } = await import("./heuristic.ts");
  const base: EvaluationInput = {
    platform: "youtube",
    avg_views: 180_000,
    followers: 300_000,
    avg_ccv: null,
    engagement_rate: 4,
    content_category: "gaming",
    content_language: "ar",
    declared_top_countries: null,
    verified_top_countries: null,
    audience_verified: false,
    sponsorship_type: "post",
    target_countries: null,
    offer_text: "",
  };
  const onShorts = fixedPrice({ ...base, views_kind: "shorts" });
  assert.equal(onShorts.shorts, "shorts");
  assert.match(priceBasisLine(onShorts), /median of your newest Shorts/);
  const fallback = fixedPrice({ ...base, views_kind: "all" });
  assert.equal(fallback.shorts, "fallback");
  assert.match(priceBasisLine(fallback, "ar"), /لا توجد أرقام Shorts/);
  // Not a Short: no Shorts sentence
  const integration = fixedPrice({ ...base, sponsorship_type: "integration" });
  assert.equal(integration.shorts, null);
  assert.doesNotMatch(priceBasisLine(integration), /Shorts/);
});
