import "server-only";
import { log } from "@/lib/log";
import { meanEngagementRate, medianViews, shortsMedianViews, shortsViewsSpread, viewsSpread } from "./engagement";
import { parseIsoDuration, splitRecentAndTop, type ChannelInputVideo, type ChannelProfileInput } from "./channel-input";

const CHANNELS_ENDPOINT = "https://www.googleapis.com/youtube/v3/channels";
const PLAYLIST_ITEMS_ENDPOINT = "https://www.googleapis.com/youtube/v3/playlistItems";
const VIDEOS_ENDPOINT = "https://www.googleapis.com/youtube/v3/videos";
/** Engagement rate and median reach use the newest 10 uploads, as before 0035. */
const RECENT_VIDEO_COUNT = 10;
/** Top content and cadence (0035) use up to 50: one playlistItems page and one videos.list call. */
const ANALYTICS_VIDEO_COUNT = 50;

export type YoutubeChannelStats = {
  subscriberCount: number | null;
  viewCount: number | null;
  videoCount: number | null;
  /** Mean of (likes + comments) / views * 100 across the RECENT_VIDEO_COUNT most recent uploads. */
  engagementRate: number | null;
  /** Median views of the recent uploads and the sample size (0031). */
  recentViews: { median: number; sample: number } | null;
  /**
   * Median views of the newest Shorts among the last 50 uploads (0058,
   * engagement.shortsMedianViews); null with fewer than three Shorts.
   */
  shortsViews: { median: number; sample: number } | null;
  /** The middle half (25th–75th percentile) of the same recent uploads' views, for the forecast (0060). */
  recentSpread: { low: number; high: number } | null;
  /** The middle half of the same Shorts' views (0060); null whenever shortsViews is. */
  shortsSpread: { low: number; high: number } | null;
  /** Up to 50 most recent uploads, newest first (0035); null when the upload list could not be read. */
  videos: SyncedVideoRow[] | null;
  /** True when the API returned fewer uploads than requested: the list is the channel's whole history. */
  videosComplete: boolean;
};

export type SyncedVideoRow = {
  video_id: string;
  title: string | null;
  published_at: string | null;
  view_count: number | null;
  like_count: number | null;
  comment_count: number | null;
};

export type YoutubeRecentVideo = {
  title: string;
  description: string;
};

/**
 * YouTube Data API v3 client — all public data via an API key (§9), no
 * OAuth. `handle` is whatever a creator entered in platform_handle, with or
 * without a leading "@".
 *
 * Not verified against a live call: outbound access to Google's API is
 * blocked from the sandbox this was built in. Confirm the response shapes
 * against one real sync before relying on this.
 */

type ChannelLookup = {
  channelId: string;
  statistics?: {
    subscriberCount?: string;
    viewCount?: string;
    videoCount?: string;
  };
  uploadsPlaylistId: string | null;
  /** From the same channels.list call (same quota cost): used by the channel profile. */
  snippet?: { title?: string; description?: string; country?: string; defaultLanguage?: string };
};

async function resolveChannel(
  key: string,
  handle: string,
): Promise<ChannelLookup | null> {
  const cleanHandle = handle.trim().replace(/^@/, "");
  if (!cleanHandle) return null;
  return channelLookup(key, `forHandle=${encodeURIComponent(cleanHandle)}`);
}

/**
 * The same channel lookup, but by the channel id the OAuth connection
 * already resolved (oauth_connections.external_account_id) — so a connected
 * creator never has to type a handle for stats or niche (the connect-once
 * flow). The id path and the handle path return the identical shape.
 */
async function resolveChannelByChannelId(
  key: string,
  channelId: string,
): Promise<ChannelLookup | null> {
  const id = channelId.trim();
  if (!id) return null;
  return channelLookup(key, `id=${encodeURIComponent(id)}`);
}

async function channelLookup(key: string, selector: string): Promise<ChannelLookup | null> {
  try {
    const url = `${CHANNELS_ENDPOINT}?part=statistics,contentDetails,snippet&${selector}&key=${encodeURIComponent(key)}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      // e.g. 403 quotaExceeded: without this the sync looked successful (report A3).
      log.warn("youtube.channels_failed", { status: response.status });
      return null;
    }

    const body: {
      items?: {
        id?: string;
        statistics?: ChannelLookup["statistics"];
        snippet?: ChannelLookup["snippet"];
        contentDetails?: { relatedPlaylists?: { uploads?: string } };
      }[];
    } = await response.json();

    const item = body.items?.[0];
    if (!item?.id) return null;

    return {
      channelId: item.id,
      statistics: item.statistics,
      uploadsPlaylistId: item.contentDetails?.relatedPlaylists?.uploads ?? null,
      snippet: item.snippet,
    };
  } catch {
    return null;
  }
}

/** Video IDs (with publication time) from the channel's uploads playlist, most recent first. Null on failure. */
async function fetchRecentVideoIds(
  key: string,
  uploadsPlaylistId: string,
  count: number = RECENT_VIDEO_COUNT,
): Promise<{ id: string; publishedAt: string | null }[] | null> {
  try {
    const url = `${PLAYLIST_ITEMS_ENDPOINT}?part=contentDetails&playlistId=${encodeURIComponent(uploadsPlaylistId)}&maxResults=${count}&key=${encodeURIComponent(key)}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      log.warn("youtube.playlist_items_failed", { status: response.status });
      return null;
    }

    const body: { items?: { contentDetails?: { videoId?: string; videoPublishedAt?: string } }[] } =
      await response.json();

    return (body.items ?? [])
      .map((item) => ({ id: item.contentDetails?.videoId ?? "", publishedAt: item.contentDetails?.videoPublishedAt ?? null }))
      .filter((v) => /^[A-Za-z0-9_-]{6,20}$/.test(v.id));
  } catch {
    return null;
  }
}

type VideoDetails = {
  id?: string;
  title?: string;
  description?: string;
  tags?: string[];
  durationSec?: number | null;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
};

/** statistics + snippet for a batch of video IDs, one call (max 50 IDs per YouTube's own limit). */
async function fetchVideoDetails(
  key: string,
  videoIds: string[],
): Promise<VideoDetails[]> {
  if (videoIds.length === 0) return [];

  try {
    const url = `${VIDEOS_ENDPOINT}?part=statistics,snippet,contentDetails&id=${videoIds.join(",")}&key=${encodeURIComponent(key)}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      log.warn("youtube.videos_failed", { status: response.status });
      return [];
    }

    const body: {
      items?: {
        id?: string;
        snippet?: { title?: string; description?: string; tags?: string[] };
        contentDetails?: { duration?: string };
        statistics?: {
          viewCount?: string;
          likeCount?: string;
          commentCount?: string;
        };
      }[];
    } = await response.json();

    return (body.items ?? []).map((item) => ({
      id: item.id,
      title: item.snippet?.title,
      description: item.snippet?.description,
      tags: Array.isArray(item.snippet?.tags) ? item.snippet.tags.filter((t) => typeof t === "string") : undefined,
      durationSec: parseIsoDuration(item.contentDetails?.duration),
      viewCount: item.statistics?.viewCount ? Number(item.statistics.viewCount) : undefined,
      likeCount: item.statistics?.likeCount ? Number(item.statistics.likeCount) : undefined,
      commentCount: item.statistics?.commentCount
        ? Number(item.statistics.commentCount)
        : undefined,
    }));
  } catch {
    return [];
  }
}

/**
 * Channel-level stats plus a computed engagement rate: channels.list gives
 * subscriber/view/video counts directly, but engagement rate needs a
 * separate multi-call chain (playlistItems -> videos.list) since it isn't a
 * single field YouTube exposes — averaged as (likes+comments)/views across
 * each of the last RECENT_VIDEO_COUNT uploads individually, not computed
 * from summed totals, so one viral outlier can't dominate the number.
 */
/** How a channel is located: a connected creator uses the OAuth channel id, a manual one a handle. */
export type ChannelRef = { channelId: string } | { handle: string };

async function resolveRef(key: string, ref: ChannelRef): Promise<ChannelLookup | null> {
  return "channelId" in ref
    ? resolveChannelByChannelId(key, ref.channelId)
    : resolveChannel(key, ref.handle);
}

export async function fetchYoutubeChannelStats(
  ref: ChannelRef,
): Promise<YoutubeChannelStats | null> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;

  const channel = await resolveRef(key, ref);
  if (!channel) return null;

  let engagementRate: number | null = null;
  let recentViews: { median: number; sample: number } | null = null;
  let shortsViews: { median: number; sample: number } | null = null;
  let recentSpread: { low: number; high: number } | null = null;
  let shortsSpread: { low: number; high: number } | null = null;
  let videos: SyncedVideoRow[] | null = null;
  let videosComplete = false;
  if (channel.uploadsPlaylistId) {
    const ids = await fetchRecentVideoIds(key, channel.uploadsPlaylistId, ANALYTICS_VIDEO_COUNT);
    if (ids) {
      const details = await fetchVideoDetails(key, ids.map((v) => v.id));
      const byId = new Map(details.map((d) => [d.id, d]));
      // Playlist order (newest first); a video the API did not return is left out.
      const ordered = ids.filter((v) => byId.has(v.id)).map((v) => ({ v, d: byId.get(v.id)! }));
      // Unchanged inputs for pricing: the newest RECENT_VIDEO_COUNT only.
      const newest = ordered.slice(0, RECENT_VIDEO_COUNT).map((x) => x.d);
      engagementRate = meanEngagementRate(newest);
      recentViews = medianViews(newest);
      // Shorts are priced on their own reach (v0.0.1): the newest Shorts in the 50.
      shortsViews = shortsMedianViews(ordered.map((x) => x.d));
      // The forecast's range (0060): the middle half of the same two samples.
      recentSpread = viewsSpread(newest.map((d) => d.viewCount));
      shortsSpread = shortsViews ? shortsViewsSpread(ordered.map((x) => x.d)) : null;
      if (details.length || !ids.length) {
        videos = ordered.map(({ v, d }) => ({
          video_id: v.id,
          title: d.title ? d.title.slice(0, 200) : null,
          published_at: v.publishedAt,
          view_count: d.viewCount ?? null,
          like_count: d.likeCount ?? null,
          comment_count: d.commentCount ?? null,
        }));
        videosComplete = ids.length < ANALYTICS_VIDEO_COUNT;
      }
    }
  }

  return {
    subscriberCount: channel.statistics?.subscriberCount
      ? Number(channel.statistics.subscriberCount)
      : null,
    viewCount: channel.statistics?.viewCount ? Number(channel.statistics.viewCount) : null,
    videoCount: channel.statistics?.videoCount ? Number(channel.statistics.videoCount) : null,
    engagementRate,
    recentViews,
    shortsViews,
    recentSpread,
    shortsSpread,
    videos,
    videosComplete,
  };
}

/**
 * Titles + descriptions of the most recent uploads, for AI niche detection
 * (src/lib/ai/niche.ts). A separate call from fetchYoutubeChannelStats
 * because it's triggered by a different action at a different time ("Detect
 * niche" vs. "Sync from YouTube") — not worth coupling two independent user
 * actions just to share one channels.list call between them.
 */
export async function fetchYoutubeRecentVideos(
  ref: ChannelRef,
): Promise<YoutubeRecentVideo[] | null> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;

  const channel = await resolveRef(key, ref);
  if (!channel?.uploadsPlaylistId) return null;

  const recent = await fetchRecentVideoIds(key, channel.uploadsPlaylistId);
  if (!recent?.length) return null;

  const videos = await fetchVideoDetails(key, recent.map((v) => v.id));
  const withTitles = videos.filter((v): v is VideoDetails & { title: string } =>
    Boolean(v.title),
  );
  if (withTitles.length === 0) return null;

  return withTitles.map((v) => ({
    title: v.title,
    description: v.description ?? "",
  }));
}

/**
 * What the channel-profile builder reads about a channel: title, description,
 * the newest uploads (titles, tags, views, length) and the most-viewed of the
 * last 50. "Top" is among those 50, not all-time: an all-time ranking needs
 * search.list (100 quota units a call), which is not worth it for a summary
 * rebuilt weekly. Null on any failure, so a caller never builds a profile from
 * half a channel.
 */
export async function fetchYoutubeChannelProfileInput(ref: ChannelRef): Promise<ChannelProfileInput | null> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;

  const channel = await resolveRef(key, ref);
  if (!channel?.uploadsPlaylistId) return null;

  const ids = await fetchRecentVideoIds(key, channel.uploadsPlaylistId, ANALYTICS_VIDEO_COUNT);
  if (!ids?.length) return null;
  const details = await fetchVideoDetails(key, ids.map((v) => v.id));
  const byId = new Map(details.map((d) => [d.id, d]));

  const videos: ChannelInputVideo[] = ids
    .filter((v) => byId.get(v.id)?.title)
    .map((v) => {
      const d = byId.get(v.id)!;
      return {
        title: d.title!,
        tags: d.tags ?? [],
        viewCount: d.viewCount ?? null,
        publishedAt: v.publishedAt,
        durationSec: d.durationSec ?? null,
      };
    });
  if (videos.length === 0) return null;

  return {
    title: channel.snippet?.title ?? "",
    description: channel.snippet?.description ?? "",
    country: channel.snippet?.country ?? null,
    defaultLanguage: channel.snippet?.defaultLanguage ?? null,
    ...splitRecentAndTop(videos),
  };
}
