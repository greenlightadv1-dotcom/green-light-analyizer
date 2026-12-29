import { test } from "node:test";
import assert from "node:assert/strict";
import { compact, flagOf, growthPct, kitTotals, kitViewer, lockKit, parsePublicKit, seesNumbers, stripContact, youtubeThumb, youtubeWatch } from "./public-kit.ts";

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
  assert.deepEqual(parsePublicKit(null), { platforms: [], topVideos: [], recentVideos: [], content: null, locked: false, hasAudience: false });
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

test("outside Green Light the kit carries no number at all", () => {
  const kit = parsePublicKit({
    platforms: [{ platform: "youtube", handle: "@donga", followers: 250000, followers_declared: 1, growth_30d: 12000, growth_base: 238000, median_views: 120000, views_low: 1, views_high: 2, shorts_median_views: 45000, shorts_low: 1, shorts_high: 2, avg_views_declared: 3, avg_live_viewers: 4, engagement_rate: 4.2, media_count: 300, synced_at: "2026-12-28T05:00:00Z", top_countries: [{ country: "EG", pct: 30 }] }],
    top_videos: [{ id: "dQw4w9WgXcQ", title: "t", views: 900000, likes: 5000, published_at: "2026-12-01T00:00:00Z" }],
    recent_videos: [{ id: "dQw4w9WgXcQ", title: "t", views: 900000, likes: 5000 }],
    content: { niche: "gaming", audience: "Egyptian teens" },
  });
  const locked = lockKit(kit);
  assert.equal(locked.locked, true);
  assert.equal(locked.hasAudience, true, "the audience section shows, closed");
  assert.deepEqual(locked.platforms, [{ platform: "youtube", handle: "@donga", followers: null, followersDeclared: null, growth30d: null, growthBase: null, medianViews: null, viewsLow: null, viewsHigh: null, shortsMedianViews: null, shortsLow: null, shortsHigh: null, avgViewsDeclared: null, avgLiveViewers: null, engagementRate: null, mediaCount: null, syncedAt: null, topCountries: [] }]);
  assert.equal(locked.topVideos[0].views, null);
  assert.equal(locked.recentVideos[0].likes, null);
  assert.equal(locked.content?.audience, null);
  assert.equal(locked.content?.niche, "gaming", "what the content is about still shows");
  assert.doesNotMatch(JSON.stringify(locked), /250000|120000|45000|900000|5000|Egyptian teens|"EG"/);
});

test("only an active company, an admin or the creator sees the numbers", () => {
  assert.equal(kitViewer({ signedIn: false }), "guest");
  assert.equal(kitViewer({ signedIn: true, role: "creator" }), "member");
  assert.equal(kitViewer({ signedIn: true, role: "creator", isOwner: true }), "owner");
  assert.equal(kitViewer({ signedIn: true, role: "company", accountStatus: "active" }), "company");
  assert.equal(kitViewer({ signedIn: true, role: "company", accountStatus: "pending" }), "member");
  assert.equal(kitViewer({ signedIn: true, role: "company", accountStatus: "active", banned: true }), "member");
  assert.equal(kitViewer({ signedIn: true, role: "admin" }), "company");
  assert.deepEqual((["guest", "member", "company", "owner"] as const).map(seesNumbers), [false, false, true, true]);
  assert.equal(parsePublicKit({ locked: true, has_audience: true }).locked, true);
  assert.equal(parsePublicKit({}).locked, false);
});
