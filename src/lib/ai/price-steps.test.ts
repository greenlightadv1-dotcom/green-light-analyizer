import { test } from "node:test";
import assert from "node:assert/strict";
import { priceSteps, type StepsInput } from "./price-steps.ts";
import { fixedPrice } from "./heuristic.ts";
import { NICHE_CPM_USD, TYPE_MULTIPLIER } from "./market-rates.ts";

const base: StepsInput = {
  platform: "youtube",
  avg_views: 12_000,
  views_source: "synced",
  followers: 80_000,
  avg_ccv: null,
  engagement_rate: 6,
  content_category: "tech",
  content_language: "ar",
  declared_top_countries: [{ country: "EG", pct: 70 }, { country: "SA", pct: 30 }],
  verified_top_countries: null,
  audience_verified: false,
  sponsorship_type: "video_dedicated",
  target_countries: ["EG"],
  offer_text: "Hi",
};

const keys = (s: { key: string }[]) => s.map((x) => x.key);

test("walks the reach, niche, deliverable, audience, size, engagement, countries and result", () => {
  const steps = priceSteps(base);
  assert.deepEqual(keys(steps), [
    "viewsSynced",
    "niche",
    "deliverable",
    "regionDeclared",
    "size_micro",
    "engagementHigh",
    "targetOverlap",
    "result",
  ]);
  const by = Object.fromEntries(steps.map((s) => [s.key, s]));
  assert.equal(by.niche.effect, "up"); // tech pays more than the middle niche
  assert.equal(by.deliverable.effect, "up"); // a dedicated video
  assert.equal(by.regionDeclared.effect, "down"); // MENA against a US audience
  assert.equal(by.targetOverlap.params?.pct, "70%");
  assert.equal(by.targetOverlap.effect, "down");
  const price = fixedPrice(base);
  assert.equal(by.result.params?.price, `$${price.recommended_price_usd.toLocaleString("en-US")}`);
});

test("never exposes a rate, multiplier or CPM", () => {
  const secret = new Set<string>([
    ...Object.values(NICHE_CPM_USD).map(String),
    ...Object.values(TYPE_MULTIPLIER).map(String),
    "0.33",
    "2.69",
    "1.21",
    "0.85",
    "0.8",
  ]);
  for (const input of [base, { ...base, sponsorship_type: "story_share" as const, content_category: "music" }, { ...base, avg_views: 300, followers: 2_000_000 }]) {
    for (const s of priceSteps(input)) {
      for (const v of Object.values(s.params ?? {})) {
        assert.ok(!secret.has(String(v)), `${s.key} exposes ${v}`);
        assert.ok(!/cpm|multiplier|×/i.test(String(v)), `${s.key} exposes ${v}`);
      }
    }
  }
});

test("typed views, unknown engagement and no target countries say so", () => {
  const steps = priceSteps({ ...base, views_source: "typed", engagement_rate: null, target_countries: null });
  assert.ok(keys(steps).includes("viewsTyped"));
  assert.ok(keys(steps).includes("engagementUnknown"));
  assert.ok(keys(steps).includes("targetNone"));
});

test("the follower floor and the creator's own price appear when they set the number", () => {
  const floor = priceSteps({ ...base, avg_views: 50, followers: 400_000, target_countries: null });
  assert.ok(keys(floor).includes("floor"));
  const own = priceSteps({ ...base, creator_rate_usd: 99_999 });
  const step = own.find((s) => s.key === "ownRate");
  assert.equal(step?.params?.rate, "$99,999");
});

test("no reach at all", () => {
  const steps = priceSteps({ ...base, avg_views: null, followers: null });
  assert.equal(steps[0].key, "noViews");
  assert.equal(steps.at(-1)?.key, "resultNone");
});

test("a live mention is priced on live viewers", () => {
  const steps = priceSteps({ ...base, platform: "twitch", sponsorship_type: "live_mention", avg_ccv: 400 });
  assert.equal(steps[0].key, "live");
  assert.equal(steps[0].params?.viewers, "400");
});
