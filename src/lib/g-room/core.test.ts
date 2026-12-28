import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  bestAndWorst,
  bestSlot,
  buildDailyQuery,
  compareToBand,
  curveFromPoints,
  explainGap,
  followerGrowth,
  kindFromContentType,
  lessonOutcome,
  localWeekdayHour,
  pacificDate,
  parseDailyReport,
  percentile,
  pickLesson,
  snapshotDay,
  typicalBand,
  wakeFor,
  weightedPct,
  type Curve,
  type LessonSignals,
  type Upload,
} from "./core.ts";
import { fill, formatCount, hourName, lessonText } from "./lessons.ts";

const curve = (id: string, views: number[], kind: Curve["kind"] = "long", avgPct: number | null = null): Curve => ({
  videoId: id,
  title: id,
  publishedAt: "2026-12-01T12:00:00Z",
  kind,
  views,
  avgPct,
});

test("percentile interpolates and handles tiny inputs", () => {
  assert.equal(percentile([], 0.5), null);
  assert.equal(percentile([7], 0.25), 7);
  assert.equal(percentile([10, 20, 30, 40, 50], 0.25), 20);
  assert.equal(percentile([10, 20], 0.5), 15);
});

test("the usual range needs four earlier videos of the same kind for that day", () => {
  const prior = [
    curve("a", [100, 200, 300]),
    curve("b", [200, 300, 400]),
    curve("c", [300, 400]),
    curve("d", [400, 500]),
    curve("s", [9000, 9900, 9999], "short"),
  ];
  const band = typicalBand(prior, "long", 3);
  assert.deepEqual(band[0], { day: 0, low: 175, mid: 250, high: 325, n: 4 });
  assert.equal(band[1]?.n, 4);
  assert.equal(band[2], null, "only two long videos reached day 2");
  assert.equal(typicalBand(prior, "short", 3)[0], null, "one Short is not a range");
});

test("the latest video is compared on the newest day both have", () => {
  const band = typicalBand([curve("a", [100, 200]), curve("b", [200, 300]), curve("c", [300, 400]), curve("d", [400, 500])], "long", 28);
  const below = compareToBand(curve("x", [50, 120, 130]), band);
  assert.equal(below?.day, 1);
  assert.equal(below?.status, "below");
  assert.equal(below?.gap, (below?.low ?? 0) - 120);
  assert.equal(compareToBand(curve("y", [400, 999]), band)?.status, "above");
  assert.equal(compareToBand(curve("z", [250, 350]), band)?.status, "within");
  assert.equal(compareToBand(curve("z", []), band), null);
  assert.equal(compareToBand(curve("z", [1, 2]), typicalBand([], "long", 28)), null);
});

test("weighted percentage viewed ignores days without a figure", () => {
  assert.equal(weightedPct([100, 300, 0], [40, 60, 90]), 55);
  assert.equal(weightedPct([100], [null]), null);
});

test("YouTube daily query covers the first 28 days and ends yesterday", () => {
  const q = buildDailyQuery("abc", "2026-12-20T20:00:00Z", new Date("2026-12-28T12:00:00Z"));
  assert.ok(q);
  assert.equal(q.get("startDate"), "2026-12-20");
  assert.equal(q.get("endDate"), "2026-12-27");
  assert.equal(q.get("filters"), "video==abc");
  assert.equal(q.get("dimensions"), "day,creatorContentType");
  const old = buildDailyQuery("abc", "2026-10-01T20:00:00Z", new Date("2026-12-28T12:00:00Z"));
  assert.equal(old?.get("endDate"), "2026-10-28");
  assert.equal(buildDailyQuery("abc", "2026-12-28T10:00:00Z", new Date("2026-12-28T12:00:00Z")), null, "went up today");
  assert.equal(pacificDate("2026-12-21T05:00:00Z"), "2026-12-20");
});

test("daily report becomes cumulative views, a kind and the weighted percentage", () => {
  const body = {
    columnHeaders: [{ name: "day" }, { name: "creatorContentType" }, { name: "views" }, { name: "averageViewPercentage" }],
    rows: [
      ["2026-12-20", "SHORTS", 1000, 80],
      ["2026-12-22", "SHORTS", 500, 60],
      ["2026-12-22", "UNSPECIFIED", 10, null],
      ["2026-11-01", "SHORTS", 99999, 99],
    ],
  };
  const r = parseDailyReport(body, "2026-12-20T20:00:00Z", "2026-12-23");
  assert.ok(r);
  assert.deepEqual(r.views, [1000, 1000, 1510, 1510]);
  assert.equal(r.kind, "short");
  assert.equal(r.avgPct, 73.2);
  assert.equal(parseDailyReport({ rows: [] }, "2026-12-20T20:00:00Z", "2026-12-23"), null);
  assert.equal(parseDailyReport({ columnHeaders: [{ name: "views" }] }, "2026-12-20T20:00:00Z", "2026-12-23"), null);
});

test("content types map to kinds", () => {
  assert.equal(kindFromContentType("shorts"), "short");
  assert.equal(kindFromContentType("VIDEO_ON_DEMAND"), "long");
  assert.equal(kindFromContentType("videoOnDemand"), "long");
  assert.equal(kindFromContentType("LIVE_STREAM"), "live");
  assert.equal(kindFromContentType("UNSPECIFIED"), null);
  assert.equal(kindFromContentType(3), null);
});

test("snapshots map to days and rebuild a curve without running ahead", () => {
  assert.equal(snapshotDay("2026-12-01T10:00:00Z", new Date("2026-12-01T11:00:00Z")), 0);
  assert.equal(snapshotDay("2026-12-01T10:00:00Z", new Date("2026-12-03T09:00:00Z")), 1);
  assert.equal(snapshotDay("2026-12-01T10:00:00Z", new Date("2027-01-15T09:00:00Z")), null);
  assert.equal(snapshotDay("2026-12-01T10:00:00Z", new Date("2026-11-30T09:00:00Z")), null);
  assert.deepEqual(curveFromPoints([{ day_index: 0, views: 10 }, { day_index: 2, views: 30 }, { day_index: 3, views: 25 }]), [10, 10, 30, 30]);
  assert.deepEqual(curveFromPoints([{ day_index: 2, views: 30 }]), [], "no snapshot on upload day means no curve");
  assert.deepEqual(curveFromPoints([]), []);
});

test("follower growth uses the snapshot closest to 30 days ago", () => {
  const now = new Date("2026-12-28T00:00:00Z");
  const g = followerGrowth(
    [
      { captured_on: "2026-11-27", subscriber_count: 1000 },
      { captured_on: "2026-11-20", subscriber_count: 900 },
      { captured_on: "2026-12-20", subscriber_count: 1100 },
    ],
    1200,
    now,
  );
  assert.deepEqual(g, { from: 1000, to: 1200, delta: 200, pct: 20, days: 31 });
  assert.equal(followerGrowth([{ captured_on: "2026-12-20", subscriber_count: 1100 }], 1200, now), null);
  assert.equal(followerGrowth([], null, now), null);
});

const now = new Date("2026-12-28T12:00:00Z");
const up = (id: string, daysAgo: number, views: number, hourUtc = 17): Upload => ({
  id,
  title: `v${id}`,
  published_at: new Date(Date.UTC(2026, 11, 28 - daysAgo, hourUtc)).toISOString(),
  views,
  likes: Math.round(views / 20),
  comments: 1,
});

test("best weekday needs eight settled uploads and two on that day", () => {
  // Fridays 2026-12-25, 12-18, 12-11 do best.
  const uploads = [up("1", 3, 9000), up("2", 10, 8000), up("3", 17, 9500), up("4", 4, 1000), up("5", 5, 1200), up("6", 6, 900), up("7", 8, 1100), up("8", 9, 1000), up("9", 1, 99999)];
  const evening = new Date("2026-12-28T20:00:00Z");
  const slot = bestSlot(uploads, "Africa/Cairo", evening);
  assert.ok(slot);
  assert.equal(slot.weekday, 5);
  assert.equal(slot.hour, 18);
  assert.equal(slot.sample, 3);
  assert.equal(bestSlot(uploads.slice(0, 5), "Africa/Cairo", evening), null);
  assert.deepEqual(localWeekdayHour("2026-12-25T22:30:00Z", "Africa/Cairo"), { weekday: 6, hour: 0 });
});

test("best and weakest skip uploads younger than 3 days", () => {
  const r = bestAndWorst([up("a", 1, 1e6), up("b", 4, 4000), up("c", 5, 1000), up("d", 6, 2000), up("e", 7, 2000), up("f", 8, 500)], now);
  assert.ok(r);
  assert.equal(r.best.upload.id, "b");
  assert.equal(r.worst.upload.id, "f");
  assert.equal(r.median, 2000);
  assert.equal(r.best.ratio, 2);
  assert.equal(bestAndWorst([up("a", 4, 1), up("b", 5, 2)], now), null);
});

test("G explains a gap only with facts it has numbers for", () => {
  const facts = explainGap({
    comparison: { day: 3, views: 100, low: 200, mid: 300, high: 400, n: 6, status: "below", gap: 100 },
    latestPct: 23,
    typicalPct: 45,
    latestSlot: { weekday: 1, hour: 15 },
    slot: { weekday: 5, hour: 18, medianViews: 1, sample: 3, overallMedian: 1 },
    gapDays: 12,
    usualGapDays: 4,
  });
  assert.deepEqual(facts.map((f) => f.kind), ["views", "retention", "timing", "spacing"]);
  assert.deepEqual(explainGap({ comparison: null, latestPct: 40, typicalPct: 41, latestSlot: null, slot: null, gapDays: 5, usualGapDays: 4 }), []);
});

const signals = (over: Partial<LessonSignals>): LessonSignals => ({
  comparison: null,
  latestPct: null,
  typicalPct: null,
  daysSinceLast: null,
  medianGapDays: null,
  consistency: null,
  bestRatio: null,
  latestEngagement: null,
  typicalEngagement: null,
  slot: null,
  latestSlot: null,
  ...over,
});
const below = { day: 2, views: 100, low: 300, mid: 400, high: 500, n: 5, status: "below" as const, gap: 200 };

test("the lesson follows the numbers", () => {
  assert.equal(pickLesson(signals({ comparison: below, latestPct: 20, typicalPct: 40 }), null)?.key, "hook");
  assert.equal(pickLesson(signals({ comparison: below, latestPct: 39, typicalPct: 40 }), null)?.key, "packaging");
  assert.equal(pickLesson(signals({ comparison: below }), null)?.key, "packaging", "unknown retention is not low retention");
  assert.equal(pickLesson(signals({ daysSinceLast: 20, medianGapDays: 4 }), null)?.key, "consistency");
  assert.equal(pickLesson(signals({ bestRatio: 3.2 }), null)?.key, "repeat_winner");
  assert.equal(pickLesson(signals({ latestEngagement: 1, typicalEngagement: 3 }), null)?.key, "engagement");
  assert.equal(pickLesson(signals({}), null), null);
});

test("the weekly pick avoids repeating last week's lesson when another fits", () => {
  const s = signals({ comparison: below, latestPct: 20, typicalPct: 40, bestRatio: 2.5 });
  assert.equal(pickLesson(s, "hook")?.key, "repeat_winner");
  assert.equal(pickLesson(signals({ bestRatio: 2.5 }), "repeat_winner")?.key, "repeat_winner");
});

test("did the lesson help: needs two settled uploads after it", () => {
  const since = "2026-12-10T00:00:00Z";
  assert.equal(lessonOutcome(1000, [up("a", 4, 5000)], since, now).status, "early");
  assert.deepEqual(lessonOutcome(1000, [up("a", 4, 1500), up("b", 6, 1300), up("c", 1, 1)], since, now), { status: "better", before: 1000, after: 1400, sample: 2 });
  assert.equal(lessonOutcome(1000, [up("a", 4, 1050), up("b", 6, 950)], since, now).status, "same");
  assert.equal(lessonOutcome(1000, [up("a", 4, 500), up("b", 6, 700)], since, now).status, "worse");
  assert.equal(lessonOutcome(null, [up("a", 4, 500), up("b", 6, 700)], since, now).status, "early");
});

test("the wake line", () => {
  assert.deepEqual(wakeFor(null, null, null, null), { kind: "connect" });
  assert.equal(wakeFor("youtube", below, 2, 4).kind, "below");
  assert.equal(wakeFor("youtube", below, 20, 4).kind, "quiet");
  assert.equal(wakeFor("tiktok", null, 1, 2).kind, "building");
});

test("lesson text fills its numbers and never shows a raw placeholder", () => {
  const t = lessonText("hook", { latest_pct: 23, typical_pct: 45 }, true);
  assert.match(t.why, /23%/);
  assert.match(t.why, /45%/);
  assert.doesNotMatch(t.why, /\{/);
  const timing = lessonText("timing", { weekday: 5, hour: 18 }, true);
  assert.match(timing.why, /الجمعة/);
  assert.match(timing.steps[0], /الجمعة/);
  assert.equal(fill("{missing}", {}, false), "…");
  assert.equal(formatCount(10500, true), "10.5 ألف");
  assert.equal(formatCount(2_300_000, false), "2.3M");
  assert.equal(hourName(21, true), "9 بالليل");
  assert.equal(hourName(0, false), "12 AM");
});
