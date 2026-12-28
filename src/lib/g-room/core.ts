/**
 * G room (CLAUDE.md §54): the maths behind "your last video against your
 * usual range", the facts G uses to explain a gap, and the rules that pick
 * the lesson of the week. Pure — no fetch, no server-only — so every branch is
 * unit-tested (core.test.ts).
 *
 * Integrity rules, the same as the rest of the product:
 *   - every number comes from a platform the creator connected; nothing is
 *     estimated or filled in;
 *   - a range needs at least MIN_BAND_VIDEOS earlier videos of the same kind
 *     with data for that day, otherwise there is no range (null), never a guess;
 *   - Shorts, long videos and live streams are never mixed in one range.
 */

export const CURVE_DAYS = 28;
export const MIN_BAND_VIDEOS = 4;
export const PRIOR_VIDEOS = 10;
export const DAY_MS = 86_400_000;

export type GPlatform = "youtube" | "tiktok" | "twitch";
export type VideoKind = "short" | "long" | "live" | "other";

/** One video's views by the end of each day since it went up (index 0 = upload day). */
export type Curve = {
  videoId: string;
  title: string | null;
  publishedAt: string;
  kind: VideoKind | null;
  /** Cumulative views; views[d] is the total by the end of day d. */
  views: number[];
  /** Views-weighted average percentage viewed over the days we have (YouTube only). */
  avgPct: number | null;
};

export type BandPoint = { day: number; low: number; mid: number; high: number; n: number };

/* ------------------------------------------------------------------ stats */

/** Linear-interpolated percentile of an ascending array; null when empty. */
export function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * Math.min(1, Math.max(0, p));
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function median(values: (number | null | undefined)[]): number | null {
  const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
  const m = percentile(nums, 0.5);
  return m === null ? null : Math.round(m * 100) / 100;
}

/* ------------------------------------------------------------- the range */

/**
 * The usual range for each day: the 25th–75th percentile of the earlier
 * videos' cumulative views on that same day. Only videos of `kind` count
 * (null kind matches null). A day with fewer than `minVideos` earlier videos
 * that reached it has no range.
 */
export function typicalBand(prior: Curve[], kind: VideoKind | null, days = CURVE_DAYS, minVideos = MIN_BAND_VIDEOS): (BandPoint | null)[] {
  const same = prior.filter((c) => c.kind === kind);
  const out: (BandPoint | null)[] = [];
  for (let day = 0; day < days; day++) {
    const vals = same.filter((c) => c.views.length > day).map((c) => c.views[day]).sort((a, b) => a - b);
    if (vals.length < minVideos) {
      out.push(null);
      continue;
    }
    out.push({
      day,
      low: Math.round(percentile(vals, 0.25) as number),
      mid: Math.round(percentile(vals, 0.5) as number),
      high: Math.round(percentile(vals, 0.75) as number),
      n: vals.length,
    });
  }
  return out;
}

export type Comparison = {
  day: number;
  views: number;
  low: number;
  mid: number;
  high: number;
  n: number;
  status: "above" | "within" | "below";
  /** How far outside the range, in views (0 when within). */
  gap: number;
};

/** The latest video on the newest day for which both it and the range have data. */
export function compareToBand(latest: Curve, band: (BandPoint | null)[]): Comparison | null {
  for (let day = Math.min(latest.views.length, band.length) - 1; day >= 0; day--) {
    const b = band[day];
    if (!b) continue;
    const views = latest.views[day];
    const status = views < b.low ? "below" : views > b.high ? "above" : "within";
    return { day, views, low: b.low, mid: b.mid, high: b.high, n: b.n, status, gap: status === "below" ? b.low - views : status === "above" ? views - b.high : 0 };
  }
  return null;
}

/** Views-weighted average percentage viewed; null without any day that has both. */
export function weightedPct(dailyViews: number[], dailyPct: (number | null)[]): number | null {
  let views = 0;
  let sum = 0;
  dailyViews.forEach((v, i) => {
    const p = dailyPct[i];
    if (typeof p === "number" && Number.isFinite(p) && v > 0) {
      views += v;
      sum += v * p;
    }
  });
  return views > 0 ? Math.round((sum / views) * 10) / 10 : null;
}

/* ------------------------------------------- YouTube Analytics (pure half) */

/** The calendar date in YouTube Analytics' time zone (Pacific). */
export function pacificDate(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

/**
 * Daily views and average percentage viewed of one video over its first
 * CURVE_DAYS days, split by content type so a Short is known to be one.
 * Ends yesterday (Pacific): today's numbers are still filling in. Null when
 * the video went up today.
 */
export function buildDailyQuery(videoId: string, publishedAt: string, now: Date): URLSearchParams | null {
  const start = pacificDate(publishedAt);
  const yesterday = addDays(pacificDate(now), -1);
  const lastDay = addDays(start, CURVE_DAYS - 1);
  const end = lastDay < yesterday ? lastDay : yesterday;
  if (end < start) return null;
  return new URLSearchParams({
    ids: "channel==MINE",
    startDate: start,
    endDate: end,
    metrics: "views,averageViewPercentage",
    dimensions: "day,creatorContentType",
    filters: `video==${videoId}`,
    sort: "day",
  });
}

export function kindFromContentType(raw: unknown): VideoKind | null {
  if (typeof raw !== "string") return null;
  const v = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (v.includes("short")) return "short";
  if (v.includes("live")) return "live";
  if (v.includes("videoondemand")) return "long";
  return v && v !== "unspecified" ? "other" : null;
}

export type DailyResult = { views: number[]; dailyViews: number[]; dailyPct: (number | null)[]; avgPct: number | null; kind: VideoKind | null };

/**
 * Parses the day × content-type report into cumulative views per day since
 * upload. Days the report leaves out had no views (YouTube omits empty
 * rows), so they count 0, never a guess. Null when the body is not the
 * documented result table.
 */
export function parseDailyReport(body: unknown, publishedAt: string, endDate: string): DailyResult | null {
  const root = body as { columnHeaders?: { name?: unknown }[]; rows?: unknown } | null;
  if (!root || !Array.isArray(root.columnHeaders)) return null;
  const names = root.columnHeaders.map((h) => (typeof h?.name === "string" ? h.name : ""));
  const iDay = names.indexOf("day");
  const iType = names.indexOf("creatorContentType");
  const iViews = names.indexOf("views");
  const iPct = names.indexOf("averageViewPercentage");
  if (iDay < 0 || iViews < 0) return null;
  const start = pacificDate(publishedAt);
  const length = Math.min(CURVE_DAYS, daysBetween(start, endDate) + 1);
  if (length <= 0) return null;
  const dailyViews = new Array<number>(length).fill(0);
  const pctSum = new Array<number>(length).fill(0);
  const pctViews = new Array<number>(length).fill(0);
  const kindViews = new Map<VideoKind, number>();
  const rows = Array.isArray(root.rows) ? (root.rows as unknown[][]) : [];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const day = row[iDay];
    const views = row[iViews];
    if (typeof day !== "string" || typeof views !== "number" || !Number.isFinite(views) || views < 0) continue;
    const idx = daysBetween(start, day);
    if (idx < 0 || idx >= length) continue;
    dailyViews[idx] += Math.round(views);
    const pct = iPct >= 0 ? row[iPct] : null;
    if (typeof pct === "number" && Number.isFinite(pct) && pct >= 0 && views > 0) {
      pctSum[idx] += pct * views;
      pctViews[idx] += views;
    }
    const kind = iType >= 0 ? kindFromContentType(row[iType]) : null;
    if (kind) kindViews.set(kind, (kindViews.get(kind) ?? 0) + views);
  }
  const dailyPct = dailyViews.map((_, i) => (pctViews[i] > 0 ? Math.round((pctSum[i] / pctViews[i]) * 100) / 100 : null));
  const views: number[] = [];
  dailyViews.reduce((acc, v) => {
    views.push(acc + v);
    return acc + v;
  }, 0);
  let kind: VideoKind | null = null;
  let best = 0;
  for (const [k, v] of kindViews) if (v > best) [kind, best] = [k, v];
  return { views, dailyViews, dailyPct, avgPct: weightedPct(dailyViews, dailyPct), kind };
}

/* ------------------------------------------ TikTok / Twitch daily snapshots */

/** The day index (0 = upload day, UTC) a snapshot taken at `capturedAt` stands for; null outside the window. */
export function snapshotDay(publishedAt: string, capturedAt: Date): number | null {
  const pub = Date.parse(publishedAt);
  if (!Number.isFinite(pub) || capturedAt.getTime() < pub) return null;
  const day = Math.floor((capturedAt.getTime() - pub) / DAY_MS);
  return day < CURVE_DAYS ? day : null;
}

/**
 * Rebuilds a curve from stored snapshots. Missing days are carried forward
 * from the day before (views only grow), and the curve stops at the last day
 * that was actually captured, so it never runs ahead of the data.
 */
export function curveFromPoints(points: { day_index: number; views: number }[]): number[] {
  if (!points.length) return [];
  const byDay = new Map<number, number>();
  for (const p of points) byDay.set(p.day_index, Math.max(byDay.get(p.day_index) ?? 0, p.views));
  const last = Math.max(...byDay.keys());
  const out: number[] = [];
  let carry: number | null = null;
  for (let d = 0; d <= last; d++) {
    const v = byDay.get(d);
    if (v !== undefined) carry = Math.max(carry ?? 0, v);
    if (carry === null) return [];
    out.push(carry);
  }
  return out;
}

/* ------------------------------------------------------- three numbers */

export type Growth = { from: number; to: number; delta: number; pct: number | null; days: number };

/**
 * Follower growth against the snapshot closest to 30 days ago (anything
 * 20–45 days old counts). Null without such a snapshot.
 */
export function followerGrowth(snapshots: { captured_on: string; subscriber_count: number | null }[], current: number | null, now: Date): Growth | null {
  if (current === null) return null;
  let best: { days: number; count: number } | null = null;
  for (const s of snapshots) {
    if (s.subscriber_count === null) continue;
    const days = Math.round((now.getTime() - Date.parse(`${s.captured_on}T00:00:00Z`)) / DAY_MS);
    if (days < 20 || days > 45) continue;
    if (!best || Math.abs(days - 30) < Math.abs(best.days - 30)) best = { days, count: s.subscriber_count };
  }
  if (!best) return null;
  const delta = current - best.count;
  return { from: best.count, to: current, delta, pct: best.count > 0 ? Math.round((delta / best.count) * 1000) / 10 : null, days: best.days };
}

export type Upload = { id: string; title: string | null; published_at: string | null; views: number | null; likes?: number | null; comments?: number | null };

export type Slot = { weekday: number; hour: number; medianViews: number; sample: number; overallMedian: number };

/** Weekday (0 = Sunday) and hour of a moment in a time zone. */
export function localWeekdayHour(iso: string, timeZone: string): { weekday: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date(iso));
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  return { weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd), hour };
}

const SETTLED_MS = 3 * DAY_MS;

/**
 * The weekday with the highest median views among uploads at least 3 days
 * old, and the 3-hour window on that day that did best. Needs 8 such uploads
 * and 2 on the winning day, otherwise null (too little to call).
 */
export function bestSlot(uploads: Upload[], timeZone: string, now: Date): Slot | null {
  const settled = uploads.filter((u) => u.published_at && u.views !== null && now.getTime() - Date.parse(u.published_at) >= SETTLED_MS);
  if (settled.length < 8) return null;
  const overall = median(settled.map((u) => u.views)) as number;
  const byDay = new Map<number, { views: number; hour: number }[]>();
  for (const u of settled) {
    const { weekday, hour } = localWeekdayHour(u.published_at as string, timeZone);
    const list = byDay.get(weekday) ?? [];
    list.push({ views: u.views as number, hour });
    byDay.set(weekday, list);
  }
  let pick: { weekday: number; med: number; list: { views: number; hour: number }[] } | null = null;
  for (const [weekday, list] of byDay) {
    if (list.length < 2) continue;
    const med = median(list.map((l) => l.views)) as number;
    if (!pick || med > pick.med) pick = { weekday, med, list };
  }
  if (!pick || pick.med <= overall) return null;
  const windows = new Map<number, number[]>();
  for (const l of pick.list) {
    const w = Math.floor(l.hour / 3) * 3;
    windows.set(w, [...(windows.get(w) ?? []), l.views]);
  }
  let hour = 0;
  let bestMed = -1;
  for (const [w, vals] of windows) {
    const m = median(vals) as number;
    if (m > bestMed) [hour, bestMed] = [w, m];
  }
  return { weekday: pick.weekday, hour, medianViews: Math.round(pick.med), sample: pick.list.length, overallMedian: Math.round(overall) };
}

/* -------------------------------------------------------- best and worst */

export type Standout = { upload: Upload; ratio: number };

/** The best and weakest of the last 20 uploads at least 3 days old, against their median. Needs 5. */
export function bestAndWorst(uploads: Upload[], now: Date): { best: Standout; worst: Standout; median: number } | null {
  const settled = uploads
    .filter((u) => u.published_at && u.views !== null && now.getTime() - Date.parse(u.published_at) >= SETTLED_MS)
    .sort((a, b) => Date.parse(b.published_at as string) - Date.parse(a.published_at as string))
    .slice(0, 20);
  if (settled.length < 5) return null;
  const med = median(settled.map((u) => u.views)) as number;
  if (med <= 0) return null;
  const sorted = [...settled].sort((a, b) => (b.views as number) - (a.views as number));
  const ratio = (u: Upload) => Math.round(((u.views as number) / med) * 100) / 100;
  return { best: { upload: sorted[0], ratio: ratio(sorted[0]) }, worst: { upload: sorted[sorted.length - 1], ratio: ratio(sorted[sorted.length - 1]) }, median: Math.round(med) };
}

/** (likes + comments) / views in percent; null when likes are hidden or views are 0. */
export function engagementPct(u: Upload): number | null {
  if (!u.views || u.views <= 0 || u.likes === null || u.likes === undefined) return null;
  return Math.round((((u.likes ?? 0) + (u.comments ?? 0)) / u.views) * 10000) / 100;
}

/* --------------------------------------------------------- explain a gap */

export type Fact =
  | { kind: "views"; day: number; views: number; low: number; high: number; status: Comparison["status"] }
  | { kind: "retention"; latest: number; typical: number }
  | { kind: "timing"; latest: { weekday: number; hour: number }; best: { weekday: number; hour: number } }
  | { kind: "spacing"; gapDays: number; usualDays: number };

export type GapInput = {
  comparison: Comparison | null;
  latestPct: number | null;
  typicalPct: number | null;
  latestSlot: { weekday: number; hour: number } | null;
  slot: Slot | null;
  /** Days between the latest upload and the one before it. */
  gapDays: number | null;
  usualGapDays: number | null;
};

/** Up to four plain facts, in the order G says them. Each needs its own numbers. */
export function explainGap(g: GapInput): Fact[] {
  const out: Fact[] = [];
  if (g.comparison) out.push({ kind: "views", day: g.comparison.day, views: g.comparison.views, low: g.comparison.low, high: g.comparison.high, status: g.comparison.status });
  if (g.latestPct !== null && g.typicalPct !== null && Math.abs(g.latestPct - g.typicalPct) >= 3) out.push({ kind: "retention", latest: g.latestPct, typical: g.typicalPct });
  if (g.latestSlot && g.slot && g.latestSlot.weekday !== g.slot.weekday) out.push({ kind: "timing", latest: g.latestSlot, best: { weekday: g.slot.weekday, hour: g.slot.hour } });
  if (g.gapDays !== null && g.usualGapDays !== null && g.usualGapDays > 0 && g.gapDays >= Math.max(2 * g.usualGapDays, g.usualGapDays + 5)) {
    out.push({ kind: "spacing", gapDays: Math.round(g.gapDays), usualDays: Math.round(g.usualGapDays * 10) / 10 });
  }
  return out;
}

/* ---------------------------------------------------- lesson of the week */

export const LESSON_KEYS = ["hook", "packaging", "consistency", "repeat_winner", "engagement", "timing"] as const;
export type LessonKey = (typeof LESSON_KEYS)[number];

export type LessonSignals = {
  comparison: Comparison | null;
  latestPct: number | null;
  typicalPct: number | null;
  daysSinceLast: number | null;
  medianGapDays: number | null;
  consistency: "regular" | "variable" | "irregular" | null;
  bestRatio: number | null;
  latestEngagement: number | null;
  typicalEngagement: number | null;
  slot: Slot | null;
  latestSlot: { weekday: number; hour: number } | null;
};

/**
 * Every lesson the numbers point to, most pressing first, each with the
 * numbers that triggered it. The weekly pick is the first that is not the
 * lesson picked last time (unless it is the only one).
 */
export function lessonCandidates(s: LessonSignals): { key: LessonKey; reason: Record<string, number> }[] {
  const out: { key: LessonKey; reason: Record<string, number> }[] = [];
  const below = s.comparison?.status === "below";
  const lowRetention = s.latestPct !== null && s.typicalPct !== null && s.latestPct < s.typicalPct * 0.85;
  if (below && lowRetention) out.push({ key: "hook", reason: { latest_pct: s.latestPct as number, typical_pct: s.typicalPct as number } });
  if (below && !lowRetention && s.comparison) out.push({ key: "packaging", reason: { views: s.comparison.views, low: s.comparison.low, day: s.comparison.day } });
  if (s.daysSinceLast !== null && s.medianGapDays !== null && s.medianGapDays > 0 && s.daysSinceLast > Math.max(2 * s.medianGapDays, s.medianGapDays + 5)) {
    out.push({ key: "consistency", reason: { days_since_last: s.daysSinceLast, usual_gap: s.medianGapDays } });
  } else if (s.consistency === "irregular" && s.medianGapDays !== null) {
    out.push({ key: "consistency", reason: { usual_gap: s.medianGapDays } });
  }
  if (s.bestRatio !== null && s.bestRatio >= 2) out.push({ key: "repeat_winner", reason: { ratio: s.bestRatio } });
  if (s.latestEngagement !== null && s.typicalEngagement !== null && s.typicalEngagement > 0 && s.latestEngagement < s.typicalEngagement * 0.7) {
    out.push({ key: "engagement", reason: { latest: s.latestEngagement, typical: s.typicalEngagement } });
  }
  if (s.slot && s.latestSlot && s.latestSlot.weekday !== s.slot.weekday) out.push({ key: "timing", reason: { weekday: s.slot.weekday, hour: s.slot.hour } });
  if (lowRetention && !below) out.push({ key: "hook", reason: { latest_pct: s.latestPct as number, typical_pct: s.typicalPct as number } });
  return out;
}

export function pickLesson(s: LessonSignals, lastKey: string | null): { key: LessonKey; reason: Record<string, number> } | null {
  const all = lessonCandidates(s);
  if (!all.length) return null;
  return all.find((c) => c.key !== lastKey) ?? all[0];
}

export const LESSON_EVERY_MS = 7 * DAY_MS;

/* ------------------------------------------------------- did it help? */

export type Outcome = { status: "early" | "better" | "same" | "worse"; before: number | null; after: number | null; sample: number };

/**
 * Median views of the uploads that went up after the lesson (and are at least
 * 3 days old) against the median when it was picked. Needs 2 such uploads;
 * within ±10% counts as the same.
 */
export function lessonOutcome(baseline: number | null, uploads: Upload[], since: string, now: Date): Outcome {
  const after = uploads.filter((u) => u.published_at && u.views !== null && Date.parse(u.published_at) > Date.parse(since) && now.getTime() - Date.parse(u.published_at) >= SETTLED_MS);
  if (after.length < 2 || baseline === null || baseline <= 0) return { status: "early", before: baseline, after: null, sample: after.length };
  const med = Math.round(median(after.map((u) => u.views)) as number);
  const change = (med - baseline) / baseline;
  return { status: change > 0.1 ? "better" : change < -0.1 ? "worse" : "same", before: baseline, after: med, sample: after.length };
}

/* ----------------------------------------------------------- wake line */

export type Wake =
  | { kind: "below"; platform: GPlatform; gapPct: number }
  | { kind: "above"; platform: GPlatform; gapPct: number }
  | { kind: "within"; platform: GPlatform }
  | { kind: "quiet"; platform: GPlatform; days: number }
  | { kind: "building"; platform: GPlatform }
  | { kind: "connect" };

/** The one line G opens the room with. */
export function wakeFor(platform: GPlatform | null, comparison: Comparison | null, daysSinceLast: number | null, medianGapDays: number | null): Wake {
  if (!platform) return { kind: "connect" };
  if (daysSinceLast !== null && medianGapDays !== null && medianGapDays > 0 && daysSinceLast > Math.max(2 * medianGapDays, medianGapDays + 5)) {
    return { kind: "quiet", platform, days: daysSinceLast };
  }
  if (!comparison) return { kind: "building", platform };
  if (comparison.status === "below") return { kind: "below", platform, gapPct: Math.round((comparison.gap / Math.max(1, comparison.low)) * 100) };
  if (comparison.status === "above") return { kind: "above", platform, gapPct: Math.round((comparison.gap / Math.max(1, comparison.high)) * 100) };
  return { kind: "within", platform };
}
