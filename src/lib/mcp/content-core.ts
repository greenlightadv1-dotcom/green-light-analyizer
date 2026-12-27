import { cadence, topContent, type Cadence, type SyncedVideo } from "../youtube/content-analytics.ts";

/**
 * The pure half of the connector's content tools (CLAUDE.md §44): turning
 * what each platform returns into one shape, and summing up a creator's
 * recent uploads so Claude can plan content in their style. Pure, tested in
 * content-core.test.ts.
 *
 * Integrity rules, the same as the rest of the product: a count the platform
 * did not return is null, never 0, and nothing is estimated.
 */

export type ContentItem = {
  platform: "youtube" | "tiktok" | "twitch";
  id: string;
  title: string | null;
  published_at: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares?: number | null;
  duration_seconds?: number | null;
  /** What kind of upload it is, when the platform says (a Twitch VOD's type, a TikTok video). */
  kind?: string | null;
};

function count(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
}

function text(v: unknown, max = 300): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return s ? s.slice(0, max) : null;
}

/** TikTok /v2/video/list/ (fields id,title,video_description,duration,create_time,view_count,like_count,comment_count,share_count). */
export function parseTikTokVideos(body: unknown): ContentItem[] | null {
  const root = body as { data?: { videos?: unknown }; error?: { code?: unknown } } | null;
  if (!root || (root.error && root.error.code !== "ok")) return null;
  const videos = Array.isArray(root.data?.videos) ? (root.data?.videos as Record<string, unknown>[]) : [];
  return videos
    .filter((v) => typeof v?.id === "string" || typeof v?.id === "number")
    .map((v) => ({
      platform: "tiktok" as const,
      id: String(v.id),
      title: text(v.title) ?? text(v.video_description),
      published_at: typeof v.create_time === "number" ? new Date(v.create_time * 1000).toISOString() : null,
      views: count(v.view_count),
      likes: count(v.like_count),
      comments: count(v.comment_count),
      shares: count(v.share_count),
      duration_seconds: count(v.duration),
      kind: "video",
    }));
}

/** Twitch "1h2m3s" → seconds; null when the format is unknown. */
export function twitchDuration(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const m = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (!m || raw === "") return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

/** Twitch Helix GET /videos?user_id=… */
export function parseTwitchVideos(body: unknown): ContentItem[] | null {
  const root = body as { data?: unknown } | null;
  if (!root || !Array.isArray(root.data)) return null;
  return (root.data as Record<string, unknown>[])
    .filter((v) => typeof v?.id === "string")
    .map((v) => ({
      platform: "twitch" as const,
      id: v.id as string,
      title: text(v.title),
      published_at: typeof v.created_at === "string" ? v.created_at : null,
      views: count(v.view_count),
      likes: null,
      comments: null,
      duration_seconds: twitchDuration(v.duration),
      kind: text(v.type, 20),
    }));
}

/** A stored YouTube upload (media_kit_videos, 0035). */
export function youtubeItem(v: { video_id: string; title: string | null; published_at: string | null; view_count: number | null; like_count: number | null; comment_count: number | null }): ContentItem {
  return {
    platform: "youtube",
    id: v.video_id,
    title: text(v.title),
    published_at: v.published_at,
    views: count(v.view_count),
    likes: count(v.like_count),
    comments: count(v.comment_count),
  };
}

export type ContentSummary = {
  sample: number;
  median_views: number | null;
  /** The best uploads by views, with (likes + comments) / views when likes are visible. */
  top: { title: string | null; published_at: string | null; views: number | null; engagement_pct: number | null }[];
  cadence: Cadence;
};

/** Median views, the top uploads and the posting rhythm over the uploads given. */
export function summarize(items: ContentItem[], now: Date, complete = false, topN = 5): ContentSummary {
  const synced: SyncedVideo[] = items.map((i) => ({
    video_id: i.id,
    title: i.title,
    published_at: i.published_at,
    view_count: i.views,
    like_count: i.likes,
    comment_count: i.comments,
  }));
  const views = items.map((i) => i.views).filter((v): v is number => v !== null).sort((a, b) => a - b);
  const mid = Math.floor(views.length / 2);
  const median = views.length === 0 ? null : views.length % 2 ? views[mid] : Math.round((views[mid - 1] + views[mid]) / 2);
  return {
    sample: items.length,
    median_views: median,
    top: topContent(synced, topN).map((t) => ({ title: t.title, published_at: t.published_at, views: t.view_count, engagement_pct: t.engagement_pct })),
    cadence: cadence(synced, now, complete),
  };
}
