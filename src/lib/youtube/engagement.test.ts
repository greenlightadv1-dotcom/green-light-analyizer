import { strict as assert } from "node:assert";
import { test } from "node:test";

import { meanEngagementRate, medianViews, shortsViewsSpread, viewsSpread } from "./engagement.ts";

test("returns null when given no videos", () => {
  assert.equal(meanEngagementRate([]), null);
});

test("returns null when every video is missing a view count", () => {
  const result = meanEngagementRate([
    { likeCount: 10, commentCount: 2 },
    { viewCount: 0, likeCount: 5, commentCount: 1 },
  ]);
  assert.equal(result, null);
});

test("computes the mean of per-video rates, not a ratio of summed totals", () => {
  // Video A: 10% engagement on 100 views. Video B: 1% engagement on 100,000
  // views. A ratio-of-sums would be dominated by B's huge view count; the
  // per-video mean should weight them equally.
  const result = meanEngagementRate([
    { viewCount: 100, likeCount: 9, commentCount: 1 },
    { viewCount: 100_000, likeCount: 900, commentCount: 100 },
  ]);
  assert.equal(result, 5.5);
});

test("excludes zero-view videos rather than counting them as 0% engagement", () => {
  const withZeroView = meanEngagementRate([
    { viewCount: 1000, likeCount: 50, commentCount: 0 },
    { viewCount: 0, likeCount: 0, commentCount: 0 },
  ]);
  const withoutIt = meanEngagementRate([{ viewCount: 1000, likeCount: 50, commentCount: 0 }]);
  assert.equal(withZeroView, withoutIt);
  assert.equal(withZeroView, 5);
});

test("rounds to two decimal places", () => {
  const result = meanEngagementRate([{ viewCount: 3, likeCount: 1, commentCount: 0 }]);
  assert.equal(result, 33.33);
});

test("hidden like counts are left out, not counted as zero (analyzer report A1)", () => {
  // Two videos at 5%; one with likes hidden must not drag the mean to 3.33%.
  const rate = meanEngagementRate([
    { viewCount: 1000, likeCount: 40, commentCount: 10 },
    { viewCount: 1000, likeCount: 45, commentCount: 5 },
    { viewCount: 1000, commentCount: 0 },
  ]);
  assert.equal(rate, 5);
  assert.equal(meanEngagementRate([{ viewCount: 100, commentCount: 3 }]), null);
});

test("median views of recent uploads (analyzer report A2)", () => {
  assert.deepEqual(medianViews([{ viewCount: 100 }, { viewCount: 9_000_000 }, { viewCount: 300 }]), { median: 300, sample: 3 });
  assert.deepEqual(medianViews([{ viewCount: 100 }, { viewCount: 300 }]), { median: 200, sample: 2 });
  assert.deepEqual(medianViews([{ viewCount: 0 }, {}]), { median: 0, sample: 1 });
  assert.equal(medianViews([]), null);
});

test("Shorts are uploads of three minutes or less; live streams (zero length) are not", async () => {
  const { isLikelyShort } = await import("./engagement.ts");
  assert.equal(isLikelyShort(15), true);
  assert.equal(isLikelyShort(180), true);
  assert.equal(isLikelyShort(181), false);
  assert.equal(isLikelyShort(0), false);
  assert.equal(isLikelyShort(null), false);
  assert.equal(isLikelyShort(undefined), false);
});

test("the Shorts median uses the newest ten Shorts and needs at least three (v0.0.1)", async () => {
  const { shortsMedianViews } = await import("./engagement.ts");
  const long = { durationSec: 900, viewCount: 50_000 };
  // Two Shorts among long videos: not enough for a median.
  assert.equal(shortsMedianViews([long, { durationSec: 30, viewCount: 1_000 }, long, { durationSec: 45, viewCount: 3_000 }]), null);
  // Three Shorts: the median ignores the long videos around them.
  assert.deepEqual(
    shortsMedianViews([long, { durationSec: 30, viewCount: 1_000 }, { durationSec: 59, viewCount: 9_000 }, long, { durationSec: 120, viewCount: 4_000 }]),
    { median: 4_000, sample: 3 },
  );
  // Twelve Shorts, newest first: only the newest ten count.
  const twelve = Array.from({ length: 12 }, (_, i) => ({ durationSec: 30, viewCount: i < 10 ? 100 : 1_000_000 }));
  assert.deepEqual(shortsMedianViews(twelve), { median: 100, sample: 10 });
});

// --- 0060: the forecast's view range ----------------------------------------

test("viewsSpread: the middle half of the counts, by linear interpolation", () => {
  // Sorted 100..1000 step 100 (10 values): 25th pct at position 2.25 -> 325, 75th at 6.75 -> 775.
  assert.deepEqual(viewsSpread([1000, 100, 900, 200, 800, 300, 700, 400, 600, 500]), { low: 325, high: 775 });
  // One viral upload barely moves it.
  assert.deepEqual(viewsSpread([100, 200, 300, 400, 5_000_000]), { low: 200, high: 400 });
});

test("viewsSpread: fewer than three known counts is no range, never a guess", () => {
  assert.equal(viewsSpread([]), null);
  assert.equal(viewsSpread([100, 200]), null);
  assert.equal(viewsSpread([100, null, undefined, NaN, -5, 200]), null);
  assert.deepEqual(viewsSpread([0, 0, 0]), { low: 0, high: 0 });
});

test("shortsViewsSpread: the same newest Shorts shortsMedianViews uses, none with fewer than three", () => {
  const long = { viewCount: 1_000_000, durationSec: 900 };
  const shorts = [1, 2, 3, 4].map((i) => ({ viewCount: i * 1000, durationSec: 40 }));
  assert.deepEqual(shortsViewsSpread([long, ...shorts, long]), viewsSpread([1000, 2000, 3000, 4000]));
  assert.equal(shortsViewsSpread([long, shorts[0], shorts[1], long]), null);
});

// Long videos and Shorts told apart by YouTube's own lists (2026-12-28).
import { splitLongAndShorts, shortsMedianOf, systemPlaylistId } from "./engagement.ts";

type V = { id: string; durationSec: number | null; viewCount?: number };
const v = (id: string, durationSec: number | null, viewCount: number): V => ({ id, durationSec, viewCount });
const mapOf = (list: V[]) => new Map(list.map((x) => [x.id, x]));

test("systemPlaylistId swaps the channel id's UC for the list's prefix", () => {
  assert.equal(systemPlaylistId("UCX6OQ3DkcsbYNE6H8uQQuVA", "UUSH"), "UUSHX6OQ3DkcsbYNE6H8uQQuVA");
  assert.equal(systemPlaylistId("UCX6OQ3DkcsbYNE6H8uQQuVA", "UULF"), "UULFX6OQ3DkcsbYNE6H8uQQuVA");
  assert.equal(systemPlaylistId("not-a-channel", "UUSH"), null);
});

test("YouTube's lists decide, even for a two-minute long video and Shorts older than the last uploads", () => {
  const uploads = [v("long2min", 120, 500), v("s1", 30, 9000), v("long1", 900, 1000)];
  const oldShorts = [v("s2", 40, 7000), v("s3", 50, 8000)];
  const split = splitLongAndShorts(uploads, mapOf([...uploads, ...oldShorts]), ["long2min", "long1"], ["s1", "s2", "s3"]);
  assert.equal(split.basis, "playlists");
  assert.deepEqual(split.long.map((x) => x.id), ["long2min", "long1"]);
  assert.deepEqual(split.shorts.map((x) => x.id), ["s1", "s2", "s3"]);
  assert.deepEqual(shortsMedianOf(split.shorts), { median: 8000, sample: 3 });
});

test("a 404 on the Shorts list means no Shorts when the long list was read", () => {
  const uploads = [v("a", 60, 100), v("b", 600, 200)];
  const split = splitLongAndShorts(uploads, mapOf(uploads), ["b"], "missing");
  assert.equal(split.basis, "playlists");
  assert.deepEqual(split.shorts, []);
  assert.deepEqual(split.long.map((x) => x.id), ["b"]);
});

test("falls back to the length rule when a list could not be read", () => {
  const uploads = [v("s", 45, 10), v("live", 0, 99), v("l", 1200, 20), v("s2", 170, 30)];
  for (const [longList, shortsList] of [[null, ["s"]], ["missing", "missing"], [["l"], null]] as const) {
    const split = splitLongAndShorts(uploads, mapOf(uploads), longList as never, shortsList as never);
    assert.equal(split.basis, "length");
    assert.deepEqual(split.long.map((x) => x.id), ["l"]);
    assert.deepEqual(split.shorts.map((x) => x.id), ["s", "s2"]);
  }
});

test("takes the newest ten of each and needs three Shorts for a Shorts median", () => {
  const longs = Array.from({ length: 12 }, (_, i) => v(`l${i}`, 600, i));
  const split = splitLongAndShorts(longs, mapOf(longs), longs.map((x) => x.id), ["l0"]);
  assert.equal(split.long.length, 10);
  assert.equal(split.long[0].id, "l0");
  assert.equal(shortsMedianOf([v("x", 20, 5), v("y", 20, 6)]), null);
});
