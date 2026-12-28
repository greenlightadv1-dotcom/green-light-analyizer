import { test } from "node:test";
import assert from "node:assert/strict";
import { compact, flagOf, growthPct, kitTotals, parsePublicKit, stripContact, youtubeThumb, youtubeWatch } from "./public-kit.ts";

test("the public bio never carries a phone number, an email or a messaging link", () => {
  assert.equal(stripContact("Gamer 🎮 للتواصل 01012345678 أو me@mail.com"), "Gamer 🎮 للتواصل أو");
  assert.equal(stripContact("Business: +20 101 234 5678\nFree Fire every day"), "Business:\nFree Fire every day");
  assert.equal(stripContact("كلمني wa.me/201012345678 يا جماعة"), "كلمني يا جماعة");
  assert.equal(stripContact("Free Fire creator since 2019, 300 videos"), "Free Fire creator since 2019, 300 videos", "ordinary numbers stay");
  assert.equal(stripContact(null), "");
});

test("the RPC's JSON is read field by field; malformed parts are dropped", () => {
  const kit = parsePublicKit({
    platforms: [
      { platform: "youtube", handle: "@donga", followers: 250000, growth_30d: 12000, growth_base: 238000, median_views: 120000, views_low: 80000, views_high: 210000, shorts_median_views: "45000", engagement_rate: 4.25, synced_at: "2026-12-28T05:00:00Z", top_countries: [{ country: "EG", pct: 30 }, { country: "eg", pct: 10 }, { country: "SA", pct: 150 }, { country: "DZ", pct: 17 }] },
      { platform: "tiktok", followers: null, followers_declared: 9000, avg_views_declared: 3000 },
      { handle: "no platform" },
    ],
    top_videos: [{ id: "dQw4w9WgXcQ", title: "منك لله يا دونجا 😂", views: 900000 }, { id: "bad id", title: "x" }, { id: "javascript:1", title: "x" }],
    recent_videos: "nope",
    content: { niche: "gaming", sub_niches: ["Free Fire", 7, ""], formats: ["Shorts"], language: "Arabic", audience: null },
  });
  assert.equal(kit.platforms.length, 2);
  assert.deepEqual(kit.platforms[0].topCountries, [{ country: "EG", pct: 30 }, { country: "DZ", pct: 17 }]);
  assert.equal(kit.platforms[0].shortsMedianViews, 45000);
  assert.equal(kit.platforms[1].followersDeclared, 9000);
  assert.deepEqual(kit.topVideos.map((v) => v.id), ["dQw4w9WgXcQ"]);
  assert.deepEqual(kit.recentVideos, []);
  assert.deepEqual(kit.content?.subNiches, ["Free Fire"]);
  assert.deepEqual(parsePublicKit(null), { platforms: [], topVideos: [], recentVideos: [], content: null });
  assert.equal(parsePublicKit({ content: { niche: null, sub_niches: [] } }).content, null, "an empty content block is no block");
});

test("growth, totals and number formatting", () => {
  assert.equal(growthPct({ growth30d: 12000, growthBase: 238000 }), 5);
  assert.equal(growthPct({ growth30d: 50, growthBase: 0 }), null);
  assert.equal(growthPct({ growth30d: null, growthBase: 1000 }), null);
  const kit = parsePublicKit({ platforms: [{ platform: "youtube", followers: 250000, median_views: 120000, shorts_median_views: 45000 }, { platform: "tiktok", followers: 50000, median_views: 200000 }] });
  assert.deepEqual(kitTotals(kit), { followers: 300000, bestViews: 200000, platforms: 2 });
  assert.equal(compact(1234), "1,234");
  assert.equal(compact(45000), "45K");
  assert.equal(compact(1250000), "1.3M");
  assert.equal(compact(null), "—");
  assert.equal(flagOf("EG"), "🇪🇬");
  assert.equal(flagOf("eg"), "");
  assert.equal(youtubeThumb("dQw4w9WgXcQ"), "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
  assert.equal(youtubeWatch("dQw4w9WgXcQ"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
});

import { cleanVideoTitle } from "./public-kit.ts";

test("a list the model stored as one string is split back; video titles lose their hashtags", () => {
  const kit = parsePublicKit({ content: { niche: "gaming", formats: ['shorts","long-form gameplay","challenge videos","shorts'] } });
  assert.deepEqual(kit.content?.formats, ["shorts", "long-form gameplay", "challenge videos"]);
  assert.equal(cleanVideoTitle("منك لله يا دونجا 😂  #freefire #فري_فاير #shorts"), "منك لله يا دونجا 😂");
  assert.equal(cleanVideoTitle("#freefire #shorts"), "#freefire #shorts", "a title that is only hashtags stays");
  assert.equal(cleanVideoTitle("Top 10 C# tips"), "Top 10 C# tips");
});
