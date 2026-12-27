import { strict as assert } from "node:assert";
import { test } from "node:test";
import { parseTikTokVideos, parseTwitchVideos, summarize, twitchDuration, youtubeItem } from "./content-core.ts";

test("TikTok videos keep only what TikTok returned", () => {
  const items = parseTikTokVideos({
    data: {
      videos: [
        { id: "1", title: "", video_description: "My best\nclip", create_time: 1767225600, view_count: 1200, like_count: 30, comment_count: 2, share_count: 1, duration: 21 },
        { id: "2", title: "Second", view_count: null },
      ],
    },
    error: { code: "ok" },
  });
  assert.ok(items);
  assert.equal(items[0].title, "My best clip");
  assert.equal(items[0].published_at, "2026-01-01T00:00:00.000Z");
  assert.equal(items[0].duration_seconds, 21);
  assert.equal(items[1].views, null, "a missing count is null, not 0");
  assert.equal(parseTikTokVideos({ error: { code: "access_token_invalid" } }), null);
});

test("Twitch VODs and their durations", () => {
  assert.equal(twitchDuration("1h2m3s"), 3723);
  assert.equal(twitchDuration("45m"), 2700);
  assert.equal(twitchDuration("weird"), null);
  const items = parseTwitchVideos({ data: [{ id: "v1", title: "Stream", created_at: "2026-12-01T10:00:00Z", view_count: 50, duration: "2h", type: "archive" }] });
  assert.ok(items);
  assert.equal(items[0].duration_seconds, 7200);
  assert.equal(items[0].likes, null);
  assert.equal(parseTwitchVideos({}), null);
});

test("a summary has the median, the top uploads and the rhythm", () => {
  const now = new Date("2026-12-27T00:00:00Z");
  const items = [10, 300, 50, 1000].map((views, i) =>
    youtubeItem({ video_id: `v${i}`, title: `T${i}`, published_at: new Date(now.getTime() - (i + 1) * 3 * 86_400_000).toISOString(), view_count: views, like_count: 1, comment_count: 0 }),
  );
  const s = summarize(items, now);
  assert.equal(s.sample, 4);
  assert.equal(s.median_views, 175);
  assert.equal(s.top[0].views, 1000);
  assert.equal(s.cadence.medianGapDays, 3);
  assert.equal(summarize([], now).median_views, null);
});
