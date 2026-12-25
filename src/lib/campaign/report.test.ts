import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  CODE_ALPHABET,
  CODE_LENGTH,
  CODE_PATTERN,
  campaignTotals,
  cleanDestination,
  clickDay,
  codeFromBytes,
  costFromAgreed,
  costFromEscrow,
  costPerViewCents,
  creatorRow,
  formatCpv,
  isCountableVisit,
  parseVideoUrl,
  type PostViews,
} from "./report.ts";

test("YouTube links of every common shape give the video id", () => {
  const id = "dQw4w9WgXcQ";
  for (const url of [
    `https://www.youtube.com/watch?v=${id}`,
    `https://youtube.com/watch?v=${id}&t=42s`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=abc`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/live/${id}`,
    `https://www.youtube.com/embed/${id}`,
  ]) {
    assert.deepEqual(parseVideoUrl(url), { platform: "youtube", videoId: id }, url);
  }
});

test("TikTok and Twitch video links give the video id", () => {
  assert.deepEqual(parseVideoUrl("https://www.tiktok.com/@someone/video/7312345678901234567?lang=ar"), {
    platform: "tiktok",
    videoId: "7312345678901234567",
  });
  assert.deepEqual(parseVideoUrl("https://www.twitch.tv/videos/2012345678"), { platform: "twitch", videoId: "2012345678" });
});

test("links the report cannot read are null, never guessed", () => {
  for (const url of [
    null,
    "",
    "not a url",
    "http://www.youtube.com/watch?v=dQw4w9WgXcQ", // not https
    "https://www.youtube.com/@channel",
    "https://www.youtube.com/watch?v=short",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://vm.tiktok.com/ZMabcdef/", // short link: no id in it
    "https://www.tiktok.com/@someone",
    "https://www.twitch.tv/someone",
    "https://www.instagram.com/reel/Cabc123/",
    "https://kick.com/someone/videos/abc",
  ]) {
    assert.equal(parseVideoUrl(url), null, String(url));
  }
});

test("cost: the wallet amount plus the company fee, or the agreed amount plus the fee", () => {
  assert.deepEqual(costFromEscrow({ amount_cents: 50_000, company_fee_cents: 2_000 }), { cents: 52_000, source: "wallet" });
  assert.equal(costFromEscrow(null), null);
  assert.equal(costFromEscrow({ amount_cents: 0, company_fee_cents: 0 }), null);
  // $500 agreed + 4% = $520.
  assert.deepEqual(costFromAgreed(500), { cents: 52_000, source: "agreed" });
  assert.deepEqual(costFromAgreed("500.00"), { cents: 52_000, source: "agreed" });
  assert.equal(costFromAgreed(null), null);
  assert.equal(costFromAgreed(0), null);
  assert.equal(costFromAgreed("abc"), null);
});

test("cost per view is cost ÷ views, and missing when either is missing or views are 0", () => {
  assert.equal(costPerViewCents(52_000, 100_000), 0.52);
  assert.equal(costPerViewCents(52_000, 0), null);
  assert.equal(costPerViewCents(null, 100), null);
  assert.equal(costPerViewCents(100, null), null);
  assert.equal(formatCpv(0.52), "$0.0052");
  assert.equal(formatCpv(5), "$0.050");
  assert.equal(formatCpv(250), "$2.50");
  assert.equal(formatCpv(null), null);
});

const post = (over: Partial<PostViews>): PostViews => ({
  deliverableId: "d",
  url: "https://youtu.be/dQw4w9WgXcQ",
  platform: "youtube",
  status: "ok",
  views: 1000,
  fetchedAt: "2026-12-25T00:00:00Z",
  ...over,
});

test("a creator's views count only the posts that were read; none read is missing, not 0", () => {
  const base = { collaborationId: "c", creatorId: "u", creatorName: "A", status: "active", clicks: 3, trackingCode: "abcd2345" };
  const r = creatorRow({
    ...base,
    cost: { cents: 10_000, source: "wallet" },
    posts: [post({ views: 4000 }), post({ status: "not_connected", views: null, platform: "tiktok" }), post({ status: "other_channel", views: 9_999_999 })],
  });
  assert.equal(r.views, 4000);
  assert.equal(r.countedPosts, 1);
  assert.equal(r.linkedPosts, 3);
  assert.equal(r.cpvCents, 2.5);

  const none = creatorRow({ ...base, cost: { cents: 10_000, source: "agreed" }, posts: [post({ status: "unsupported", views: null })] });
  assert.equal(none.views, null);
  assert.equal(none.cpvCents, null);
});

test("campaign totals: cost per view only over creators whose views were counted", () => {
  const base = { status: "active", trackingCode: null };
  const rows = [
    creatorRow({ ...base, collaborationId: "1", creatorId: "a", creatorName: "A", clicks: 10, cost: { cents: 20_000, source: "wallet" }, posts: [post({ views: 10_000 })] }),
    creatorRow({ ...base, collaborationId: "2", creatorId: "b", creatorName: "B", clicks: null, cost: { cents: 30_000, source: "agreed" }, posts: [post({ views: 30_000 })] }),
    creatorRow({ ...base, collaborationId: "3", creatorId: "c", creatorName: "C", clicks: 5, cost: { cents: 99_000, source: "wallet" }, posts: [] }),
  ];
  const t = campaignTotals(rows);
  assert.equal(t.creators, 3);
  assert.equal(t.views, 40_000);
  assert.equal(t.clicks, 15);
  assert.equal(t.costCents, 149_000);
  assert.equal(t.cpvCents, 50_000 / 40_000);
  assert.equal(t.creatorsWithoutViews, 1);

  const empty = campaignTotals([]);
  assert.equal(empty.views, null);
  assert.equal(empty.clicks, null);
  assert.equal(empty.costCents, null);
  assert.equal(empty.cpvCents, null);
});

test("tracking codes use the safe alphabet and the stored pattern", () => {
  const code = codeFromBytes(new Uint8Array([0, 1, 2, 255, 128, 64, 31, 32]));
  assert.equal(code.length, CODE_LENGTH);
  assert.ok(CODE_PATTERN.test(code));
  for (const ch of code) assert.ok(CODE_ALPHABET.includes(ch));
});

test("destination: the company's own https page only", () => {
  assert.equal(cleanDestination("https://shop.example.com/offer?utm_source=gl"), "https://shop.example.com/offer?utm_source=gl");
  assert.equal(cleanDestination("  https://example.com  "), "https://example.com/");
  assert.equal(cleanDestination("http://example.com"), null);
  assert.equal(cleanDestination("javascript:alert(1)"), null);
  assert.equal(cleanDestination("https://localhost/x"), null);
  assert.equal(cleanDestination("https://user:pass@example.com"), null);
  assert.equal(cleanDestination(`https://example.com/${"a".repeat(600)}`), null);
  assert.equal(cleanDestination(42), null);
  assert.equal(cleanDestination("https://www.greenlightadvs.com/go/abcd2345", "greenlightadvs.com"), null);
  assert.equal(cleanDestination("https://greenlightadvs.com/know-your-worth", "www.greenlightadvs.com"), "https://greenlightadvs.com/know-your-worth");
});

test("previews, crawlers and scripts are not counted as clicks", () => {
  const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  assert.equal(isCountableVisit(phone, "GET"), true);
  assert.equal(isCountableVisit(phone, "HEAD"), false);
  for (const ua of ["WhatsApp/2.23.20.0", "facebookexternalhit/1.1", "Mozilla/5.0 (compatible; Discordbot/2.0)", "Twitterbot/1.0", "curl/8.4.0", "python-requests/2.31", null, ""]) {
    assert.equal(isCountableVisit(ua, "GET"), false, String(ua));
  }
  assert.equal(clickDay(new Date("2026-12-25T23:59:59Z")), "2026-12-25");
});
