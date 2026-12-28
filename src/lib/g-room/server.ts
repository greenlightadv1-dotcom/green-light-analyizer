import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { REPORTS_ENDPOINT } from "@/lib/oauth/youtube-geo";
import { getValidAccessToken } from "@/lib/oauth/youtube";
import { credentials, validAccessToken } from "@/lib/connect/server";
import { parseTikTokVideos, parseTwitchVideos, type ContentItem } from "@/lib/mcp/content-core";
import { cadence } from "@/lib/youtube/content-analytics";
import { consumeRateLimit } from "@/lib/rate-limit";
import { nearestFreeDay } from "@/lib/news/script";
import { lessonText } from "./lessons";
import {
  CURVE_DAYS,
  DAY_MS,
  LESSON_EVERY_MS,
  PRIOR_VIDEOS,
  bestAndWorst,
  bestSlot,
  buildDailyQuery,
  compareToBand,
  curveFromPoints,
  engagementPct,
  explainGap,
  followerGrowth,
  lessonOutcome,
  localWeekdayHour,
  median,
  pickLesson,
  snapshotDay,
  typicalBand,
  wakeFor,
  weightedPct,
  parseDailyReport,
  type BandPoint,
  type Comparison,
  type Curve,
  type Fact,
  type GPlatform,
  type Growth,
  type LessonKey,
  type Outcome,
  type Slot,
  type Standout,
  type Upload,
  type VideoKind,
  type Wake,
} from "./core";

/**
 * The G room's server half (CLAUDE.md §54): reads the creator's own video
 * numbers from the platforms they connected, keeps the per-day views in
 * video_daily_views (0067), and puts together what the page shows. Nothing
 * here calls an AI model; every sentence on the page is built from these
 * numbers by fixed rules (core.ts, lessons.ts).
 */

export const G_ROOM_TIME_ZONE = "Africa/Cairo";
const REFETCH_MS = 12 * 60 * 60 * 1000;
const RETENTION_MS = 60 * DAY_MS;
const FETCH_TIMEOUT_MS = 8_000;

type Admin = ReturnType<typeof createAdminClient>;

function missingTable(code: string | undefined): boolean {
  return code === "42P01" || code === "PGRST205";
}

/** False until 0067 is applied; the page then shows the numbers it can without curves or lessons. */
export async function gRoomReady(admin: Admin = createAdminClient()): Promise<boolean> {
  const { error } = await admin.from("video_daily_views").select("id", { head: true, count: "exact" }).limit(1);
  return !error || !missingTable(error.code);
}

/* ----------------------------------------------------------- stored curves */

type PointRow = { video_id: string; published_at: string; kind: VideoKind | null; day_index: number; views: number; avg_view_pct: number | null; captured_at: string };

async function loadPoints(admin: Admin, userId: string, platform: GPlatform, videoIds?: string[]): Promise<PointRow[]> {
  let q = admin
    .from("video_daily_views")
    .select("video_id, published_at, kind, day_index, views, avg_view_pct, captured_at")
    .eq("user_id", userId)
    .eq("platform", platform)
    .order("published_at", { ascending: false })
    .limit(1000);
  if (videoIds) q = q.in("video_id", videoIds);
  const { data, error } = await q;
  if (error) {
    if (!missingTable(error.code)) log.warn("g_room.points_read_failed", { error });
    return [];
  }
  return (data ?? []) as PointRow[];
}

/** Groups stored rows into curves, newest video first. */
export function curvesFrom(rows: PointRow[], titles: Map<string, string | null>): Curve[] {
  const byVideo = new Map<string, PointRow[]>();
  for (const r of rows) byVideo.set(r.video_id, [...(byVideo.get(r.video_id) ?? []), r]);
  const out: Curve[] = [];
  for (const [videoId, list] of byVideo) {
    const views = curveFromPoints(list.map((r) => ({ day_index: r.day_index, views: Number(r.views) })));
    if (!views.length) continue;
    const daily = views.map((v, i) => (i === 0 ? v : v - views[i - 1]));
    const pctByDay = new Map(list.map((r) => [r.day_index, r.avg_view_pct === null ? null : Number(r.avg_view_pct)]));
    out.push({
      videoId,
      title: titles.get(videoId) ?? null,
      publishedAt: list[0].published_at,
      kind: list[0].kind,
      views,
      avgPct: weightedPct(daily, views.map((_, i) => pctByDay.get(i) ?? null)),
    });
  }
  return out.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

type PointInsert = { user_id: string; platform: GPlatform; video_id: string; published_at: string; kind: VideoKind | null; day_index: number; views: number; avg_view_pct: number | null; captured_at: string };

async function savePoints(admin: Admin, rows: PointInsert[]): Promise<boolean> {
  if (!rows.length) return true;
  const { error } = await admin.from("video_daily_views").upsert(rows, { onConflict: "user_id,platform,video_id,day_index" });
  if (error) {
    if (!missingTable(error.code)) log.warn("g_room.points_write_failed", { error });
    return false;
  }
  return true;
}

/* ---------------------------------------------------------------- YouTube */

type YouTubeVideo = { video_id: string; title: string | null; published_at: string | null; view_count: number | null; like_count: number | null; comment_count: number | null };

async function youtubeVideos(admin: Admin, userId: string): Promise<YouTubeVideo[] | null> {
  const { data: kit } = await admin.from("media_kits").select("id").eq("creator_id", userId).eq("platform", "youtube").maybeSingle();
  if (!kit) return null;
  const { data } = await admin
    .from("media_kit_videos")
    .select("video_id, title, published_at, view_count, like_count, comment_count")
    .eq("media_kit_id", kit.id)
    .order("published_at", { ascending: false })
    .limit(50);
  return (data ?? []) as YouTubeVideo[];
}

/**
 * Reads the per-day views of the newest video and the PRIOR_VIDEOS before it
 * from YouTube Analytics, only for videos whose stored curve is missing days
 * and was last read more than 12 hours ago. A failed read leaves the stored
 * curve as it was.
 */
async function refreshYouTube(admin: Admin, userId: string, videos: YouTubeVideo[], now: Date, deadline: number): Promise<void> {
  const targets = videos.filter((v) => v.published_at && buildDailyQuery(v.video_id, v.published_at, now)).slice(0, PRIOR_VIDEOS + 1);
  if (!targets.length) return;
  const existing = await loadPoints(admin, userId, "youtube", targets.map((t) => t.video_id));
  const stale = targets.filter((t) => {
    const rows = existing.filter((r) => r.video_id === t.video_id);
    const ageDays = Math.floor((now.getTime() - Date.parse(t.published_at as string)) / DAY_MS);
    const want = Math.min(CURVE_DAYS, ageDays);
    if (rows.length >= want && rows.length > 0) return false;
    const last = Math.max(0, ...rows.map((r) => Date.parse(r.captured_at)));
    return now.getTime() - last > REFETCH_MS;
  });
  if (!stale.length) return;
  const limit = await consumeRateLimit("g_room_refresh", userId);
  if (!limit.allowed) return;
  const token = await getValidAccessToken(userId);
  if (!token) return;
  for (const v of stale) {
    if (Date.now() > deadline) break;
    const query = buildDailyQuery(v.video_id, v.published_at as string, now);
    if (!query) continue;
    try {
      const res = await fetch(`${REPORTS_ENDPOINT}?${query}`, { headers: { authorization: `Bearer ${token}`, accept: "application/json" }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!res.ok) {
        log.warn("g_room.youtube_daily_failed", { status: res.status });
        if (res.status === 401 || res.status === 403) break;
        continue;
      }
      const parsed = parseDailyReport(await res.json(), v.published_at as string, query.get("endDate") as string);
      if (!parsed) continue;
      const captured = now.toISOString();
      await savePoints(
        admin,
        parsed.views.map((views, day) => ({
          user_id: userId,
          platform: "youtube" as const,
          video_id: v.video_id,
          published_at: v.published_at as string,
          kind: parsed.kind,
          day_index: day,
          views,
          avg_view_pct: parsed.dailyPct[day],
          captured_at: captured,
        })),
      );
    } catch (error) {
      log.warn("g_room.youtube_daily_error", { error });
    }
  }
}

/* -------------------------------------------------------- TikTok / Twitch */

/** The creator's recent TikTok or Twitch uploads from their own connection; null when it can't be read. */
export async function liveUploads(userId: string, platform: "tiktok" | "twitch"): Promise<ContentItem[] | null> {
  const creds = credentials(platform);
  if (!creds) return null;
  const access = await validAccessToken(userId, platform, creds);
  if (!access) return null;
  try {
    if (platform === "tiktok") {
      const fields = "id,title,video_description,duration,create_time,view_count,like_count,comment_count,share_count";
      const res = await fetch(`https://open.tiktokapis.com/v2/video/list/?fields=${fields}`, {
        method: "POST",
        headers: { authorization: `Bearer ${access.token}`, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ max_count: 20 }),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      return res.ok ? parseTikTokVideos(await res.json()) : null;
    }
    if (!access.externalId) return null;
    const res = await fetch(`https://api.twitch.tv/helix/videos?user_id=${encodeURIComponent(access.externalId)}&first=20`, {
      headers: { authorization: `Bearer ${access.token}`, "client-id": creds.clientId, accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    return res.ok ? parseTwitchVideos(await res.json()) : null;
  } catch (error) {
    log.warn("g_room.live_uploads_failed", { platform, error });
    return null;
  }
}

function twitchKind(kind: string | null | undefined): VideoKind {
  return kind === "archive" ? "live" : kind === "highlight" || kind === "upload" ? "long" : "other";
}

/** Stores today's view count of every upload still in its first 28 days. */
export async function snapshotUploads(admin: Admin, userId: string, platform: "tiktok" | "twitch", items: ContentItem[], now: Date): Promise<number> {
  const rows = items
    .filter((i) => i.published_at && i.views !== null)
    .map((i) => ({ i, day: snapshotDay(i.published_at as string, now) }))
    .filter((x): x is { i: ContentItem; day: number } => x.day !== null)
    .map(({ i, day }): PointInsert => ({
      user_id: userId,
      platform,
      video_id: i.id.slice(0, 64),
      published_at: i.published_at as string,
      kind: platform === "tiktok" ? "short" : twitchKind(i.kind),
      day_index: day,
      views: i.views as number,
      avg_view_pct: null,
      captured_at: now.toISOString(),
    }));
  return (await savePoints(admin, rows)) ? rows.length : 0;
}

/** Deletes stored points older than 60 days (the daily job). */
export async function pruneOldPoints(admin: Admin = createAdminClient(), now: Date = new Date()): Promise<void> {
  const { error } = await admin.from("video_daily_views").delete().lt("captured_at", new Date(now.getTime() - RETENTION_MS).toISOString());
  if (error && !missingTable(error.code)) log.warn("g_room.prune_failed", { error });
}

/* ------------------------------------------------------------- the room */

export type PlatformStats = {
  platform: GPlatform | "kick" | "instagram" | "facebook";
  connected: boolean;
  followers: number | null;
  growth: Growth | null;
  medianViews: number | null;
  slot: Slot | null;
};

export type RoomChart = {
  platform: GPlatform;
  title: string | null;
  videoId: string;
  publishedAt: string;
  kind: VideoKind | null;
  views: number[];
  band: (BandPoint | null)[];
  comparison: Comparison | null;
  facts: Fact[];
  /** Earlier videos of the same kind that went into the range. */
  priorCount: number;
};

export type RoomLesson = {
  id: string;
  key: LessonKey;
  platform: GPlatform;
  reason: Record<string, number>;
  createdAt: string;
  triedAt: string | null;
  example: { title: string | null; views: number | null } | null;
  outcome: Outcome;
};

export type RoomData = {
  ready: boolean;
  primary: GPlatform | null;
  wake: Wake;
  platforms: PlatformStats[];
  chart: RoomChart | null;
  /** Why there is no chart: no platform, too few videos, or still collecting (TikTok/Twitch). */
  chartNote: "connect" | "few_videos" | "collecting" | "not_ready" | null;
  standouts: { platform: GPlatform; best: Standout; worst: Standout; median: number; bestPct: number | null; worstPct: number | null } | null;
  lesson: RoomLesson | null;
  history: RoomLesson[];
};

const ALL_PLATFORMS = ["youtube", "tiktok", "twitch", "kick", "instagram", "facebook"] as const;

type KitRow = { platform: string; subscriber_count: number | null; recent_median_views?: number | null; avg_views: number | null; analytics_oauth_connected: boolean | null; stats_synced_at?: string | null };

function toUploads(items: ContentItem[]): Upload[] {
  return items.map((i) => ({ id: i.id, title: i.title, published_at: i.published_at, views: i.views, likes: i.likes, comments: i.comments }));
}

/** Everything the G room page shows, for one creator. Reads platforms at most every 12 hours per video. */
export async function buildRoom(userId: string, now: Date = new Date()): Promise<RoomData> {
  const admin = createAdminClient();
  const deadline = Date.now() + 20_000;
  const ready = await gRoomReady(admin);

  const [{ data: kits }, { data: connections }] = await Promise.all([
    admin.from("media_kits").select("*").eq("creator_id", userId),
    admin.from("oauth_connections").select("platform").eq("creator_id", userId),
  ]);
  const connected = new Set((connections ?? []).map((c) => c.platform as string));
  const kitBy = new Map(((kits ?? []) as KitRow[]).map((k) => [k.platform, k]));

  const uploads = new Map<GPlatform, Upload[]>();
  const yt = connected.has("youtube") ? await youtubeVideos(admin, userId) : null;
  if (yt) uploads.set("youtube", yt.map((v) => ({ id: v.video_id, title: v.title, published_at: v.published_at, views: v.view_count, likes: v.like_count, comments: v.comment_count })));
  for (const p of ["tiktok", "twitch"] as const) {
    if (!connected.has(p)) continue;
    const items = await liveUploads(userId, p);
    if (!items) continue;
    uploads.set(p, toUploads(items));
    if (ready) await snapshotUploads(admin, userId, p, items, now);
  }
  if (ready && yt?.length) await refreshYouTube(admin, userId, yt, now, deadline);

  // Snapshots for the three numbers.
  const { data: snaps } = await admin
    .from("media_kit_snapshots")
    .select("platform, captured_on, subscriber_count")
    .eq("creator_id", userId)
    .gte("captured_on", new Date(now.getTime() - 50 * DAY_MS).toISOString().slice(0, 10));

  const platforms: PlatformStats[] = ALL_PLATFORMS.map((p) => {
    const kit = kitBy.get(p);
    const isConnected = connected.has(p) || (p === "youtube" && kit?.analytics_oauth_connected === true);
    const list = uploads.get(p as GPlatform) ?? [];
    const followers = isConnected ? (kit?.subscriber_count ?? null) : null;
    return {
      platform: p,
      connected: isConnected,
      followers,
      growth: isConnected ? followerGrowth((snaps ?? []).filter((s) => s.platform === p) as { captured_on: string; subscriber_count: number | null }[], followers, now) : null,
      medianViews: !isConnected ? null : list.length ? median(list.map((u) => u.views)) : (kit?.recent_median_views ?? null),
      slot: list.length ? bestSlot(list, G_ROOM_TIME_ZONE, now) : null,
    };
  });

  const order: GPlatform[] = ["youtube", "tiktok", "twitch"];
  const primary = order.find((p) => (uploads.get(p) ?? []).length > 0) ?? order.find((p) => connected.has(p)) ?? null;

  let chart: RoomChart | null = null;
  let chartNote: RoomData["chartNote"] = primary ? null : "connect";
  let lessonPlatform: GPlatform | null = null;
  let signalsReady = false;
  let comparison: Comparison | null = null;
  let latestCurve: Curve | null = null;
  let priorCurves: Curve[] = [];

  if (primary && !ready) chartNote = "not_ready";
  if (primary && ready) {
    const list = uploads.get(primary) ?? [];
    const titles = new Map(list.map((u) => [u.id, u.title]));
    const curves = curvesFrom(await loadPoints(admin, userId, primary), titles);
    latestCurve = curves[0] ?? null;
    if (latestCurve) {
      priorCurves = curves.slice(1, PRIOR_VIDEOS + 1);
      const band = typicalBand(priorCurves, latestCurve.kind);
      comparison = compareToBand(latestCurve, band);
      const sameKind = priorCurves.filter((c) => c.kind === latestCurve!.kind);
      const latestUpload = list.find((u) => u.id === latestCurve!.videoId) ?? null;
      const idx = list.findIndex((u) => u.id === latestCurve!.videoId);
      const previous = idx >= 0 ? list.slice(idx + 1).find((u) => u.published_at) : undefined;
      const cad = cadence(list.map((u) => ({ video_id: u.id, title: u.title, published_at: u.published_at, view_count: u.views, like_count: u.likes ?? null, comment_count: u.comments ?? null })), now, false);
      const slot = bestSlot(list, G_ROOM_TIME_ZONE, now);
      const latestSlot = latestUpload?.published_at ? localWeekdayHour(latestUpload.published_at, G_ROOM_TIME_ZONE) : null;
      chart = {
        platform: primary,
        title: latestCurve.title,
        videoId: latestCurve.videoId,
        publishedAt: latestCurve.publishedAt,
        kind: latestCurve.kind,
        views: latestCurve.views,
        band,
        comparison,
        priorCount: sameKind.length,
        facts: explainGap({
          comparison,
          latestPct: latestCurve.avgPct,
          typicalPct: median(sameKind.map((c) => c.avgPct)),
          latestSlot,
          slot,
          gapDays: latestUpload?.published_at && previous?.published_at ? (Date.parse(latestUpload.published_at) - Date.parse(previous.published_at)) / DAY_MS : null,
          usualGapDays: cad.medianGapDays,
        }),
      };
      if (!comparison) chartNote = primary === "youtube" ? "few_videos" : "collecting";
      lessonPlatform = primary;
      signalsReady = true;
    } else {
      chartNote = primary === "youtube" ? "few_videos" : "collecting";
    }
  }

  // Best and weakest.
  let standouts: RoomData["standouts"] = null;
  if (primary) {
    const bw = bestAndWorst(uploads.get(primary) ?? [], now);
    if (bw) {
      const { data: pctRows } = ready
        ? await admin.from("video_daily_views").select("video_id, day_index, views, avg_view_pct").eq("user_id", userId).eq("platform", primary).in("video_id", [bw.best.upload.id, bw.worst.upload.id])
        : { data: [] as { video_id: string; day_index: number; views: number; avg_view_pct: number | null }[] };
      const pctOf = (id: string) => {
        const rows = (pctRows ?? []).filter((r) => r.video_id === id).sort((a, b) => a.day_index - b.day_index);
        const views = rows.map((r) => Number(r.views));
        return weightedPct(views.map((v, i) => (i === 0 ? v : v - views[i - 1])), rows.map((r) => (r.avg_view_pct === null ? null : Number(r.avg_view_pct))));
      };
      standouts = { platform: primary, ...bw, bestPct: pctOf(bw.best.upload.id), worstPct: pctOf(bw.worst.upload.id) };
    }
  }

  // Lesson of the week and the last four.
  let lesson: RoomLesson | null = null;
  let history: RoomLesson[] = [];
  if (ready) {
    const { data: rows, error } = await admin
      .from("g_room_lessons")
      .select("id, platform, lesson_key, reason, baseline_median, tried_at, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5);
    if (error && !missingTable(error.code)) log.warn("g_room.lessons_read_failed", { error });
    let list = (rows ?? []) as { id: string; platform: GPlatform; lesson_key: LessonKey; reason: Record<string, number>; baseline_median: number | null; tried_at: string | null; created_at: string }[];
    const newest = list[0];
    if (lessonPlatform && signalsReady && (!newest || now.getTime() - Date.parse(newest.created_at) >= LESSON_EVERY_MS)) {
      const ups = uploads.get(lessonPlatform) ?? [];
      const latest = ups.find((u) => u.id === latestCurve?.videoId) ?? ups[0];
      const cad = cadence(ups.map((u) => ({ video_id: u.id, title: u.title, published_at: u.published_at, view_count: u.views, like_count: u.likes ?? null, comment_count: u.comments ?? null })), now, false);
      const sameKind = priorCurves.filter((c) => c.kind === latestCurve?.kind);
      const bw = bestAndWorst(ups, now);
      const pick = pickLesson(
        {
          comparison,
          latestPct: latestCurve?.avgPct ?? null,
          typicalPct: median(sameKind.map((c) => c.avgPct)),
          daysSinceLast: cad.daysSinceLast,
          medianGapDays: cad.medianGapDays,
          consistency: cad.consistency,
          bestRatio: bw?.best.ratio ?? null,
          latestEngagement: latest ? engagementPct(latest) : null,
          typicalEngagement: median(ups.slice(1, 11).map(engagementPct)),
          slot: bestSlot(ups, G_ROOM_TIME_ZONE, now),
          latestSlot: latest?.published_at ? localWeekdayHour(latest.published_at, G_ROOM_TIME_ZONE) : null,
        },
        newest?.lesson_key ?? null,
      );
      if (pick) {
        const baseline = median(ups.filter((u) => u.published_at && now.getTime() - Date.parse(u.published_at) >= 3 * DAY_MS).slice(0, 10).map((u) => u.views));
        const { data: inserted, error: insertError } = await admin
          .from("g_room_lessons")
          .insert({ user_id: userId, platform: lessonPlatform, lesson_key: pick.key, reason: pick.reason, baseline_median: baseline === null ? null : Math.round(baseline) })
          .select("id, platform, lesson_key, reason, baseline_median, tried_at, created_at")
          .single();
        if (insertError) log.warn("g_room.lesson_insert_failed", { error: insertError });
        else list = [inserted as (typeof list)[number], ...list];
      }
    }
    const toLesson = (r: (typeof list)[number]): RoomLesson => {
      const ups = uploads.get(r.platform) ?? [];
      const bw = bestAndWorst(ups, now);
      const example = r.lesson_key === "repeat_winner" || r.lesson_key === "timing" ? bw?.best.upload : ups[0];
      return {
        id: r.id,
        key: r.lesson_key,
        platform: r.platform,
        reason: r.reason ?? {},
        createdAt: r.created_at,
        triedAt: r.tried_at,
        example: example ? { title: example.title, views: example.views } : null,
        outcome: lessonOutcome(r.baseline_median === null ? null : Number(r.baseline_median), ups, r.created_at, now),
      };
    };
    lesson = list[0] ? toLesson(list[0]) : null;
    history = list.slice(1, 5).map(toLesson);
  }

  const primaryUploads = primary ? (uploads.get(primary) ?? []) : [];
  const cad = cadence(primaryUploads.map((u) => ({ video_id: u.id, title: u.title, published_at: u.published_at, view_count: u.views, like_count: null, comment_count: null })), now, false);

  return {
    ready,
    primary,
    wake: wakeFor(primary, comparison, cad.daysSinceLast, cad.medianGapDays),
    platforms,
    chart,
    chartNote,
    standouts,
    lesson,
    history,
  };
}

/* ------------------------------------------------------ try a lesson */

export type TryResult = { ok: true; planDate: string } | { ok: false; reason: "not_found" | "already" | "too_many" | "save_failed" };

/**
 * "جربها في الخطة": adds the lesson's experiment to the Content Plan on the
 * nearest free day from tomorrow, as an idea the creator fills in. Once per
 * lesson.
 */
export async function tryLesson(userId: string, lessonId: string, ar: boolean, now: Date = new Date()): Promise<TryResult> {
  const admin = createAdminClient();
  const { data: lesson } = await admin
    .from("g_room_lessons")
    .select("id, lesson_key, reason, tried_at")
    .eq("id", lessonId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!lesson) return { ok: false, reason: "not_found" };
  if (lesson.tried_at) return { ok: false, reason: "already" };
  const key = lesson.lesson_key as LessonKey;
  const text = lessonText(key, (lesson.reason ?? {}) as Record<string, number>, ar);

  const today = now.toISOString().slice(0, 10);
  const [{ data: rows }, { data: kit }] = await Promise.all([
    admin.from("content_plan_items").select("plan_date").eq("user_id", userId).gte("plan_date", today),
    admin.from("media_kits").select("id").eq("creator_id", userId).eq("platform", "youtube").maybeSingle(),
  ]);
  const day = nearestFreeDay(today, new Set((rows ?? []).map((r) => String(r.plan_date))));
  if (!day) return { ok: false, reason: "too_many" };
  const { data: item, error } = await admin
    .from("content_plan_items")
    .insert({ user_id: userId, media_kit_id: kit?.id ?? null, plan_date: day, status: "idea", source: "ai", title: text.planTitle.slice(0, 160), idea: text.planIdea.slice(0, 1000) })
    .select("id")
    .single();
  if (error || !item) {
    log.error("g_room.try_lesson_failed", { code: error?.code });
    return { ok: false, reason: error?.message?.includes("content_plan:too_many") ? "too_many" : "save_failed" };
  }
  const { error: updateError } = await admin.from("g_room_lessons").update({ tried_at: now.toISOString(), plan_item_id: item.id }).eq("id", lessonId).eq("user_id", userId);
  if (updateError) log.warn("g_room.lesson_mark_failed", { code: updateError.code });
  return { ok: true, planDate: day };
}

/* ------------------------------------------------- the daily snapshot job */

/**
 * Daily: today's view count of every TikTok and Twitch upload in its first 28
 * days, for every creator who connected one, so the range fills in even when
 * they don't open the room. Then old rows are deleted.
 */
export async function snapshotAll(deadlineAt: number, now: Date = new Date()): Promise<{ creators: number; points: number }> {
  const admin = createAdminClient();
  if (!(await gRoomReady(admin))) return { creators: 0, points: 0 };
  const { data } = await admin.from("oauth_connections").select("creator_id, platform").in("platform", ["tiktok", "twitch"]);
  let creators = 0;
  let points = 0;
  for (const row of (data ?? []) as { creator_id: string; platform: "tiktok" | "twitch" }[]) {
    if (Date.now() > deadlineAt) break;
    const items = await liveUploads(row.creator_id, row.platform);
    if (!items) continue;
    creators++;
    points += await snapshotUploads(admin, row.creator_id, row.platform, items, now);
  }
  await pruneOldPoints(admin, now);
  return { creators, points };
}
