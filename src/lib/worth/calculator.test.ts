import { strict as assert } from "node:assert";
import { test } from "node:test";

import { fixedPrice } from "../ai/heuristic.ts";
import { WORTH_DELIVERABLES, WORTH_PLATFORMS, cleanCount, worthPrices } from "./calculator.ts";

test("nothing to price on gives no prices", () => {
  assert.deepEqual(worthPrices({ platform: "youtube", followers: null, avgViews: null, niche: "gaming", audience: "egypt" }), []);
  assert.deepEqual(worthPrices({ platform: "tiktok", followers: 0, avgViews: -5, niche: "gaming", audience: "egypt" }), []);
});

test("one price per deliverable the platform sells, each with low ≤ recommended ≤ high", () => {
  for (const platform of WORTH_PLATFORMS) {
    const prices = worthPrices({ platform, followers: 120_000, avgViews: 20_000, niche: "gaming", audience: "egypt" });
    assert.deepEqual(prices.map((p) => p.type), [...WORTH_DELIVERABLES[platform]], platform);
    for (const p of prices) {
      assert.ok(p.lowUsd <= p.recommendedUsd && p.recommendedUsd <= p.highUsd, `${platform} ${p.type}`);
      assert.ok(p.recommendedUsd >= 25, "never under the $25 floor of roundPrice");
    }
  }
});

test("the calculator is the analyzer's price, not a new formula", () => {
  const [integration] = worthPrices({ platform: "youtube", followers: 80_000, avgViews: 30_000, niche: "tech", audience: "gulf" });
  const analyzer = fixedPrice({
    platform: "youtube",
    avg_views: 30_000,
    views_kind: "all",
    followers: 80_000,
    avg_ccv: null,
    engagement_rate: null,
    content_category: "tech",
    content_language: null,
    declared_top_countries: [{ country: "AE", pct: 100 }],
    verified_top_countries: null,
    audience_verified: false,
    sponsorship_type: "integration",
    target_countries: null,
    offer_text: "",
  });
  assert.equal(integration.recommendedUsd, analyzer.recommended_price_usd);
  assert.deepEqual([integration.lowUsd, integration.highUsd], [analyzer.price_range_usd.low, analyzer.price_range_usd.high]);
});

test("a dedicated video costs more than an integration, a Short less", () => {
  const [integration, dedicated, short] = worthPrices({ platform: "youtube", followers: null, avgViews: 100_000, niche: "gaming", audience: "us" });
  assert.ok(dedicated.recommendedUsd > integration.recommendedUsd);
  assert.ok(short.recommendedUsd < integration.recommendedUsd);
  assert.equal(short.shortsFallback, true, "no Shorts figure: priced on usual views, and said so");
});

test("a YouTube Short uses Shorts views when given", () => {
  const without = worthPrices({ platform: "youtube", followers: null, avgViews: 10_000, niche: "gaming", audience: "us" })[2];
  const withShorts = worthPrices({ platform: "youtube", followers: null, avgViews: 10_000, shortsViews: 200_000, niche: "gaming", audience: "us" })[2];
  assert.equal(withShorts.shortsFallback, false);
  assert.ok(withShorts.recommendedUsd > without.recommendedUsd);
});

test("Twitch and Kick are priced on live viewers, not the follower floor alone", () => {
  const small = worthPrices({ platform: "kick", followers: null, avgViews: 50, niche: "gaming", audience: "arab" })[0];
  const big = worthPrices({ platform: "kick", followers: null, avgViews: 2_000, niche: "gaming", audience: "arab" })[0];
  assert.equal(big.basis, "reach");
  assert.ok(big.recommendedUsd > small.recommendedUsd, "more live viewers, higher price");
});

test("followers alone still give a price (the follower floor)", () => {
  const [p] = worthPrices({ platform: "tiktok", followers: 300_000, avgViews: null, niche: "beauty", audience: "egypt" });
  assert.equal(p.basis, "followers");
});

test("a US audience is worth more than an Egyptian one", () => {
  const eg = worthPrices({ platform: "youtube", followers: null, avgViews: 50_000, niche: "tech", audience: "egypt" })[0];
  const us = worthPrices({ platform: "youtube", followers: null, avgViews: 50_000, niche: "tech", audience: "us" })[0];
  assert.ok(us.recommendedUsd > eg.recommendedUsd);
});

test("counts accept commas, Arabic thousands separators and spaces", () => {
  assert.equal(cleanCount("12,500"), 12_500);
  assert.equal(cleanCount("12٬500"), 12_500);
  assert.equal(cleanCount(" 900 "), 900);
  assert.equal(cleanCount(""), null);
  assert.equal(cleanCount("abc"), null);
});
