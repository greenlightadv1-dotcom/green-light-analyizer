import { strict as assert } from "node:assert";
import { test } from "node:test";

import { CONTENT_CATEGORIES } from "../taxonomy.ts";
import {
  DEFAULT_NICHE_CPM_USD,
  NICHE_CPM_USD,
  REGION_MULTIPLIER,
  TYPE_MULTIPLIER,
  marketRate,
  nicheCpmUsd,
  regionFactor,
  regionOf,
  sizeTier,
} from "./market-rates.ts";

test("every content category the app offers has a sourced rate, except other", () => {
  for (const category of CONTENT_CATEGORIES) {
    if (category === "other") continue;
    assert.ok(NICHE_CPM_USD[category] > 0, `${category} has no market rate`);
  }
  assert.equal(nicheCpmUsd("other"), DEFAULT_NICHE_CPM_USD);
  assert.equal(nicheCpmUsd("  Finance "), 41);
  assert.equal(nicheCpmUsd(null), DEFAULT_NICHE_CPM_USD);
});

test("niche order follows the sources: finance and tech above gaming, music lowest", () => {
  assert.ok(NICHE_CPM_USD.finance > NICHE_CPM_USD.beauty);
  assert.ok(NICHE_CPM_USD.beauty > NICHE_CPM_USD.gaming);
  assert.ok(NICHE_CPM_USD.gaming > NICHE_CPM_USD.music);
});

test("deliverables are priced against one integration", () => {
  assert.equal(TYPE_MULTIPLIER.integration, 1);
  assert.equal(TYPE_MULTIPLIER.video_dedicated, 1.75);
  assert.ok(TYPE_MULTIPLIER.story_share < TYPE_MULTIPLIER.post);
});

test("countries map to regions; unknown codes fall to the rest of the world", () => {
  assert.equal(regionOf("eg"), "mena_other");
  assert.equal(regionOf("SA"), "gulf");
  assert.equal(regionOf("AE"), "gulf");
  assert.equal(regionOf("US"), "us");
  assert.equal(regionOf("IN"), "south_asia");
  assert.equal(regionOf("XX"), "rest_of_world");
  assert.equal(REGION_MULTIPLIER.us, 1);
});

test("region factor weights each country by its share of the audience", () => {
  // 60% Egypt (0.3) + 40% Saudi Arabia (0.5) = 0.38
  assert.deepEqual(regionFactor([{ country: "EG", pct: 60 }, { country: "SA", pct: 40 }]), {
    multiplier: 0.38,
    basis: "audience",
  });
  // shares that do not add to 100 are scaled to the listed part
  assert.equal(regionFactor([{ country: "US", pct: 30 }]).multiplier, 1);
  // no countries: Arabic content is read as a Middle East and North Africa audience
  assert.deepEqual(regionFactor(null, "ar"), { multiplier: 0.33, basis: "language" });
  assert.deepEqual(regionFactor([], "en"), { multiplier: 0.84, basis: "unknown" });
});

test("smaller creators cost more per view", () => {
  assert.equal(sizeTier(1_000).tier, "nano");
  assert.equal(sizeTier(10_000).tier, "micro");
  assert.equal(sizeTier(20_000).tier, "mid");
  assert.equal(sizeTier(40_000).tier, "macro");
  assert.equal(sizeTier(500_000).tier, "mega");
  assert.ok(sizeTier(1_000).multiplier > sizeTier(500_000).multiplier);
});

test("market rate: 25k views, gaming, US audience, one integration lands in the published $250–630", () => {
  const r = marketRate({
    avgViews: 25_000,
    category: "gaming",
    sponsorshipType: "integration",
    audienceCountries: [{ country: "US", pct: 100 }],
  });
  assert.ok(r);
  // 25 × $17.5 × 1 × 1 × 1 (mid) = 437.5
  assert.equal(r.usd, 437.5);
  assert.ok(r.usd >= 250 && r.usd <= 630);
});

test("market rate: no reach, no price", () => {
  assert.equal(marketRate({ avgViews: 0, category: "tech", sponsorshipType: "post" }), null);
  assert.equal(marketRate({ avgViews: null, category: "tech", sponsorshipType: "post" }), null);
});
