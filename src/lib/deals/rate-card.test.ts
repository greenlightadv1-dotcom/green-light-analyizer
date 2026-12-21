import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RATE_CARD_TYPES,
  buildRateTable,
  formHasRateCard,
  parseRateCard,
  rateFieldName,
  readRateCardForm,
  resolvePrice,
  statsPriceUsd,
} from "./rate-card.ts";

test("statsPriceUsd: the owner example, priced from the market table", () => {
  // 50k views × $41 tech × 1 integration × 0.84 unknown audience × 0.8 mega × (5% / 4) = 1722 → 1720
  assert.equal(statsPriceUsd({ avg_views: 50_000, engagement_rate: 5, content_category: "Tech" }, "integration"), 1720);
});

test("statsPriceUsd: the audience's countries move the price", () => {
  const kit = { avg_views: 50_000, engagement_rate: 5, content_category: "tech" };
  // Egypt is 0.3 of a US audience: 50 × 41 × 0.3 × 0.8 × 1.25 = 615 → 620 (rounded to $10)
  assert.equal(statsPriceUsd({ ...kit, declared_top_countries: [{ country: "EG", pct: 100 }] }, "integration"), 620);
  // a US audience: 50 × 41 × 1 × 0.8 × 1.25 = 2050
  assert.equal(statsPriceUsd({ ...kit, declared_top_countries: [{ country: "US", pct: 100 }] }, "integration"), 2050);
  // Arabic with no countries on file: 0.33
  assert.equal(statsPriceUsd({ ...kit, content_language: "ar" }, "integration"), 680);
  // verified geography counts only while fresh; stale verified falls back to declared
  const stale = {
    ...kit,
    declared_top_countries: [{ country: "EG", pct: 100 }],
    verified_top_countries: [{ country: "US", pct: 100 }],
    audience_verified: true,
    verified_geo_synced_at: "2000-01-01T00:00:00.000Z",
  };
  assert.equal(statsPriceUsd(stale, "integration"), 620);
});

test("statsPriceUsd: no reach means no stats price", () => {
  assert.equal(statsPriceUsd({ avg_views: 0, engagement_rate: 5, content_category: "tech" }, "post"), null);
  assert.equal(statsPriceUsd({ avg_views: null, engagement_rate: 5, content_category: "tech" }, "post"), null);
});

test("statsPriceUsd: unknown category and engagement fall back to defaults, floor $25", () => {
  // 10k × $24.5 default × 1.75 dedicated × 0.84 unknown audience × 1.21 micro × 1 (unknown engagement counts as normal) = 435.8 → 440
  assert.equal(statsPriceUsd({ avg_views: 10_000, engagement_rate: null, content_category: "cooking" }, "video_dedicated"), 440);
  // tiny reach is floored at $25
  assert.equal(statsPriceUsd({ avg_views: 100, engagement_rate: 1, content_category: null }, "story_share"), 25);
  // numeric column can arrive as a string from PostgREST
  assert.equal(statsPriceUsd({ avg_views: 50_000, engagement_rate: "5.00", content_category: "tech" }, "integration"), 1720);
});

test("resolvePrice: creator price counts unless the stats price is higher", () => {
  assert.deepEqual(resolvePrice(500, 300), { creatorUsd: 500, statsUsd: 300, priceUsd: 500, basis: "creator" });
  assert.deepEqual(resolvePrice(300, 500), { creatorUsd: 300, statsUsd: 500, priceUsd: 500, basis: "stats" });
  assert.deepEqual(resolvePrice(400, 400), { creatorUsd: 400, statsUsd: 400, priceUsd: 400, basis: "creator" });
  assert.deepEqual(resolvePrice(400, null), { creatorUsd: 400, statsUsd: null, priceUsd: 400, basis: "creator" });
  assert.deepEqual(resolvePrice(null, 250), { creatorUsd: null, statsUsd: 250, priceUsd: 250, basis: "stats" });
  assert.equal(resolvePrice(null, null), null);
});

test("parseRateCard keeps only known deliverables with usable amounts", () => {
  assert.deepEqual(
    parseRateCard({ post: 120, integration: "300.456", other: 50, story_share: -5, live_mention: 2_000_000, video_dedicated: "abc" }),
    { post: 120, integration: 300.46 },
  );
  assert.deepEqual(parseRateCard(null), {});
  assert.deepEqual(parseRateCard([1, 2]), {});
  assert.deepEqual(parseRateCard("post"), {});
});

test("readRateCardForm: blank is unset, a bad value is an error", () => {
  const form = (values: Record<string, string>) => (name: string) => values[name];
  assert.deepEqual(readRateCardForm(form({ rate_post: "150", rate_integration: " ", rate_video_dedicated: "999.5" })), {
    ok: true,
    value: { post: 150, video_dedicated: 999.5 },
  });
  assert.deepEqual(readRateCardForm(form({ rate_post: "1e3" })), { ok: false, error: "rateCard.invalidPrice" });
  assert.deepEqual(readRateCardForm(form({ rate_post: "-4" })), { ok: false, error: "rateCard.invalidPrice" });
  assert.deepEqual(readRateCardForm(form({ rate_post: "0" })), { ok: false, error: "rateCard.invalidPrice" });
  assert.deepEqual(readRateCardForm(form({ rate_post: "5000000" })), { ok: false, error: "rateCard.invalidPrice" });
  assert.deepEqual(readRateCardForm(form({})), { ok: true, value: {} });
});

test("formHasRateCard detects whether the page sent price fields", () => {
  assert.equal(formHasRateCard((n) => n === rateFieldName("post")), true);
  assert.equal(formHasRateCard(() => false), false);
});

test("buildRateTable lists every priced platform × deliverable", () => {
  const rows = buildRateTable([
    { platform: "youtube", avg_views: 50_000, engagement_rate: 5, content_category: "tech", rate_card: { integration: 500, post: 2_000 } },
    { platform: "twitch", avg_views: 0, engagement_rate: null, content_category: null, rate_card: { live_mention: 80 } },
    { platform: "kick", avg_views: 0, engagement_rate: null, content_category: null, rate_card: null },
  ]);
  const yt = rows.filter((r) => r.platform === "youtube");
  assert.equal(yt.length, RATE_CARD_TYPES.length);
  const integration = yt.find((r) => r.type === "integration");
  assert.deepEqual(integration, { platform: "youtube", type: "integration", creatorUsd: 500, statsUsd: 1720, priceUsd: 1720, basis: "stats" });
  const post = yt.find((r) => r.type === "post");
  assert.equal(post?.basis, "creator");
  assert.equal(post?.priceUsd, 2_000);
  assert.deepEqual(rows.filter((r) => r.platform === "twitch"), [
    { platform: "twitch", type: "live_mention", creatorUsd: 80, statsUsd: null, priceUsd: 80, basis: "creator" },
  ]);
  assert.equal(rows.some((r) => r.platform === "kick"), false);
});

test("readFollowerForm: blank is not set, commas are fine, anything else is a whole number", async () => {
  const { readFollowerForm } = await import("./rate-card.ts");
  assert.deepEqual(readFollowerForm(""), { ok: true, value: null });
  assert.deepEqual(readFollowerForm(" 120,000 "), { ok: true, value: 120_000 });
  assert.equal(readFollowerForm("12.5").ok, false);
  assert.equal(readFollowerForm("-3").ok, false);
  assert.equal(readFollowerForm("3000000000").ok, false);
});
