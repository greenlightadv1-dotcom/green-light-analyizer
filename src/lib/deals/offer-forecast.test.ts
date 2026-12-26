import { test } from "node:test";
import assert from "node:assert/strict";
import { fixedPrice } from "../ai/heuristic.ts";
import {
  evaluationInputFromKit,
  forecastFields,
  offerForecast,
  parseTargetCountries,
  pickOfferKit,
  viewsForecast,
  type ForecastKit,
} from "./offer-forecast.ts";

const NOW = new Date("2026-12-26T12:00:00Z");
const DAY = 86_400_000;
const recent = new Date(NOW.getTime() - 2 * DAY).toISOString();
const old = new Date(NOW.getTime() - 40 * DAY).toISOString();

function youtube(extra: Partial<ForecastKit> = {}): ForecastKit {
  return {
    platform: "youtube",
    avg_views: 20_000,
    recent_median_views: 20_000,
    recent_views_sample: 10,
    recent_views_low: 12_000,
    recent_views_high: 31_000,
    youtube_stats_synced_at: recent,
    subscriber_count: 150_000,
    engagement_rate: 4,
    content_category: "gaming",
    content_language: "ar",
    declared_top_countries: [{ country: "EG", pct: 60 }, { country: "SA", pct: 40 }],
    verified_top_countries: null,
    audience_verified: false,
    ...extra,
  };
}

test("pickOfferKit: the most average views wins, kits without a figure last", () => {
  const a = { platform: "twitch", avg_views: null };
  const b = { platform: "youtube", avg_views: 5000 };
  const c = { platform: "tiktok", avg_views: 9000 };
  assert.equal(pickOfferKit([a, b, c]), c);
  assert.equal(pickOfferKit([a]), a);
  assert.equal(pickOfferKit([]), null);
  // A tie keeps the first, the order the database returned.
  const d = { platform: "facebook", avg_views: 9000 };
  assert.equal(pickOfferKit([c, d]), c);
});

test("the forecast's price is exactly the Co-Pilot preview's fixed price", () => {
  const kit = youtube({ rate_card: { integration: 50 } });
  for (const type of ["integration", "video_dedicated", "post", "live_mention"] as const) {
    for (const targets of [null, ["EG"], ["US", "GB"]]) {
      const preview = fixedPrice(evaluationInputFromKit(kit, { sponsorship_type: type, target_countries: targets, offer_text: "Hi" }, NOW));
      const f = offerForecast({ kit, type, targetCountries: targets, now: NOW });
      if (preview.recommended_price_usd > 0) {
        assert.equal(f.price?.recommendedUsd, preview.recommended_price_usd, `${type} ${targets}`);
        assert.equal(f.price?.lowUsd, preview.price_range_usd.low);
        assert.equal(f.price?.highUsd, preview.price_range_usd.high);
      } else {
        assert.equal(f.price, null);
      }
    }
  }
});

test("views: a fresh YouTube sync with 0060 gives the real middle half and the median", () => {
  const v = viewsForecast(youtube(), "integration", NOW);
  assert.deepEqual(v, { available: true, kind: "views", source: "synced", typical: 20_000, low: 12_000, high: 31_000, sample: 10, rangePending: false });
});

test("views: synced but no range yet (0060 not applied or no sync since) shows the median and says so", () => {
  const v = viewsForecast(youtube({ recent_views_low: undefined, recent_views_high: undefined }), "video_dedicated", NOW);
  assert.equal(v.available && v.typical, 20_000);
  assert.equal(v.available && v.low, null);
  assert.equal(v.available && v.rangePending, true);
});

test("views: a range that does not contain the median is dropped, not shown", () => {
  const v = viewsForecast(youtube({ recent_views_low: 25_000, recent_views_high: 40_000 }), "integration", NOW);
  assert.equal(v.available && v.low, null);
});

test("views: stale stats count as typed by the creator, with no range", () => {
  const v = viewsForecast(youtube({ youtube_stats_synced_at: old }), "integration", NOW);
  assert.deepEqual(v, { available: true, kind: "views", source: "self_reported", typical: 20_000, low: null, high: null, sample: null, rangePending: false });
});

test("views: a Short uses the Shorts figures only, or is not available", () => {
  const withShorts = youtube({ shorts_median_views: 80_000, shorts_views_sample: 8, shorts_views_low: 50_000, shorts_views_high: 140_000 });
  assert.deepEqual(viewsForecast(withShorts, "post", NOW), {
    available: true, kind: "shorts", source: "synced", typical: 80_000, low: 50_000, high: 140_000, sample: 8, rangePending: false,
  });
  // Long videos never stand in for Shorts views.
  assert.deepEqual(viewsForecast(youtube(), "post", NOW), { available: false, reason: "no_shorts" });
  // Shorts figures from a stale sync do not count either.
  assert.deepEqual(viewsForecast({ ...withShorts, youtube_stats_synced_at: old }, "post", NOW), { available: false, reason: "no_shorts" });
});

test("views: live mention is average live viewers, typed by the creator", () => {
  assert.deepEqual(viewsForecast({ platform: "twitch", avg_views: null, avg_ccv: 850, engagement_rate: null, content_category: null }, "live_mention", NOW), {
    available: true, kind: "live_viewers", source: "self_reported", typical: 850, low: null, high: null, sample: null, rangePending: false,
  });
  assert.deepEqual(viewsForecast(youtube(), "live_mention", NOW), { available: false, reason: "no_live" });
});

test("views: story, other, no kit and no views each say why they are not available", () => {
  assert.deepEqual(viewsForecast(youtube(), "story_share", NOW), { available: false, reason: "story" });
  assert.deepEqual(viewsForecast(youtube(), "other", NOW), { available: false, reason: "other_type" });
  assert.deepEqual(viewsForecast(null, "integration", NOW), { available: false, reason: "no_views" });
  assert.deepEqual(viewsForecast(null, "live_mention", NOW), { available: false, reason: "no_live" });
  assert.deepEqual(
    viewsForecast({ platform: "instagram", avg_views: null, engagement_rate: null, content_category: null }, "post", NOW),
    { available: false, reason: "no_views" },
  );
});

test("views: a connected TikTok's synced median beats the typed one, with its range", () => {
  const kit: ForecastKit = {
    platform: "tiktok",
    avg_views: 3000,
    recent_median_views: 9000,
    recent_views_sample: 20,
    recent_views_low: 4000,
    recent_views_high: 15_000,
    stats_synced_at: recent,
    engagement_rate: null,
    content_category: null,
  };
  const v = viewsForecast(kit, "post", NOW);
  assert.equal(v.available && v.source, "synced");
  assert.equal(v.available && v.typical, 9000);
  assert.equal(v.available && v.high, 15_000);
});

test("offer position and cost per 1,000 views", () => {
  const kit = youtube();
  const base = offerForecast({ kit, type: "integration", now: NOW });
  assert.ok(base.price);
  const { lowUsd, highUsd, recommendedUsd } = base.price!;
  assert.equal(base.offerPosition, null);
  // No amount typed: cost at the recommended price; more views make each one cheaper.
  assert.deepEqual(base.costPer1000, {
    amountUsd: recommendedUsd,
    fromOffer: false,
    lowUsd: Math.round((recommendedUsd / 31_000) * 1000 * 100) / 100,
    highUsd: Math.round((recommendedUsd / 12_000) * 1000 * 100) / 100,
  });
  assert.equal(offerForecast({ kit, type: "integration", offeredUsd: lowUsd - 1, now: NOW }).offerPosition, "below");
  assert.equal(offerForecast({ kit, type: "integration", offeredUsd: recommendedUsd, now: NOW }).offerPosition, "within");
  assert.equal(offerForecast({ kit, type: "integration", offeredUsd: highUsd + 1, now: NOW }).offerPosition, "above");
  const typed = offerForecast({ kit, type: "integration", offeredUsd: 600, now: NOW }).costPer1000;
  assert.deepEqual(typed, { amountUsd: 600, fromOffer: true, lowUsd: 19.35, highUsd: 50 });
  // Live viewers are not views, so no cost per view.
  assert.equal(offerForecast({ kit: { ...kit, avg_ccv: 500 }, type: "live_mention", now: NOW }).costPer1000, null);
});

test("no numbers at all: no price, no views, never a zero", () => {
  const f = offerForecast({ kit: null, type: "integration", now: NOW });
  assert.equal(f.price, null);
  assert.equal(f.views.available, false);
  assert.equal(f.costPer1000, null);
  assert.equal(f.offerPosition, null);
});

test("the creator's own price counts when it is above the stats price", () => {
  const f = offerForecast({ kit: youtube({ rate_card: { integration: 99_000 } }), type: "integration", now: NOW });
  assert.equal(f.price?.basis, "creator");
  assert.equal(f.price?.recommendedUsd, 99_000);
});

test("parseTargetCountries reads codes the way the preview does", () => {
  assert.deepEqual(parseTargetCountries(" eg, sa\nae ,,"), ["EG", "SA", "AE"]);
  assert.deepEqual(parseTargetCountries(""), []);
});

test("forecastFields keeps only the pricing fields", () => {
  const out = forecastFields({ ...youtube(), creator_id: "x", platform_handle: "h" } as unknown as ForecastKit);
  assert.equal("creator_id" in out, false);
  assert.equal("platform_handle" in out, false);
  assert.equal(out.recent_views_high, 31_000);
});
