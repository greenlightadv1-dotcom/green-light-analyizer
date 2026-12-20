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

test("statsPriceUsd: the owner example, without the geography factor", () => {
  // 50k views × $25 tech CPM × 0.45 integration × (5% / 4) = 703.125 → 700
  assert.equal(statsPriceUsd({ avg_views: 50_000, engagement_rate: 5, content_category: "Tech" }, "integration"), 700);
});

test("statsPriceUsd: no reach means no stats price", () => {
  assert.equal(statsPriceUsd({ avg_views: 0, engagement_rate: 5, content_category: "tech" }, "post"), null);
  assert.equal(statsPriceUsd({ avg_views: null, engagement_rate: 5, content_category: "tech" }, "post"), null);
});

test("statsPriceUsd: unknown category and engagement fall back to defaults, floor $25", () => {
  // 10k × $15 × 1 × (3/4 = 0.75) = 112.5 → 110
  assert.equal(statsPriceUsd({ avg_views: 10_000, engagement_rate: null, content_category: "cooking" }, "video_dedicated"), 110);
  // tiny reach is floored at $25
  assert.equal(statsPriceUsd({ avg_views: 100, engagement_rate: 1, content_category: null }, "story_share"), 25);
  // numeric column can arrive as a string from PostgREST
  assert.equal(statsPriceUsd({ avg_views: 50_000, engagement_rate: "5.00", content_category: "tech" }, "integration"), 700);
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
    { platform: "youtube", avg_views: 50_000, engagement_rate: 5, content_category: "tech", rate_card: { integration: 500, post: 900 } },
    { platform: "twitch", avg_views: 0, engagement_rate: null, content_category: null, rate_card: { live_mention: 80 } },
    { platform: "kick", avg_views: 0, engagement_rate: null, content_category: null, rate_card: null },
  ]);
  const yt = rows.filter((r) => r.platform === "youtube");
  assert.equal(yt.length, RATE_CARD_TYPES.length);
  const integration = yt.find((r) => r.type === "integration");
  assert.deepEqual(integration, { platform: "youtube", type: "integration", creatorUsd: 500, statsUsd: 700, priceUsd: 700, basis: "stats" });
  const post = yt.find((r) => r.type === "post");
  assert.equal(post?.basis, "creator");
  assert.equal(post?.priceUsd, 900);
  assert.deepEqual(rows.filter((r) => r.platform === "twitch"), [
    { platform: "twitch", type: "live_mention", creatorUsd: 80, statsUsd: null, priceUsd: 80, basis: "creator" },
  ]);
  assert.equal(rows.some((r) => r.platform === "kick"), false);
});
