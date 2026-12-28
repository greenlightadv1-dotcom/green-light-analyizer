export type VideoEngagementInput = {
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
};

/**
 * Mean of (likes + comments) / views * 100 across the given videos —
 * per-video, not from summed totals, so one viral outlier can't dominate
 * the number. Videos with no recorded view count are excluded rather than
 * treated as a 0% engagement data point. Returns null (never 0) when there
 * is nothing to average, so a caller can't mistake "no data" for "no
 * engagement".
 */
export function meanEngagementRate(videos: VideoEngagementInput[]): number | null {
  const rates = videos
    // A hidden like count is omitted by the API, not zero: counting it as 0
    // understated engagement for every channel that hides likes (analyzer
    // report A1). Such videos are left out of the mean.
    .filter((v) => v.viewCount && v.viewCount > 0 && v.likeCount !== undefined)
    .map((v) => (((v.likeCount ?? 0) + (v.commentCount ?? 0)) / v.viewCount!) * 100);

  if (rates.length === 0) return null;
  const mean = rates.reduce((sum, r) => sum + r, 0) / rates.length;
  return Math.round(mean * 100) / 100;
}

/**
 * Median views of the given uploads (videos with a known view count only),
 * and how many it is the median of. Median, not mean, so one viral upload
 * does not stand for the channel's typical reach. Null when there is nothing.
 */
export function medianViews(videos: VideoEngagementInput[]): { median: number; sample: number } | null {
  const views = videos.map((v) => v.viewCount).filter((n): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0).sort((a, b) => a - b);
  if (!views.length) return null;
  const mid = Math.floor(views.length / 2);
  const median = views.length % 2 ? views[mid] : Math.round((views[mid - 1] + views[mid]) / 2);
  return { median, sample: views.length };
}

/**
 * YouTube Shorts (v0.0.1). The Data API has no "is a Short" field, so an
 * upload counts as a Short by its length: YouTube allows Shorts up to three
 * minutes (since 15 October 2024). A regular video of three minutes or less
 * is counted too; that is the known limit of this rule. Live streams and
 * premieres report a zero length and are left out.
 */
export const SHORT_MAX_SECONDS = 180;
/** The newest this many Shorts give the Shorts median, the same window as regular reach. */
export const SHORTS_SAMPLE_MAX = 10;
/** Fewer Shorts than this and there is no Shorts median: two uploads are not a pattern. */
export const SHORTS_SAMPLE_MIN = 3;

export function isLikelyShort(durationSec: number | null | undefined): boolean {
  return typeof durationSec === "number" && Number.isFinite(durationSec) && durationSec > 0 && durationSec <= SHORT_MAX_SECONDS;
}

/**
 * Median views of the newest Shorts among the given uploads (newest first),
 * or null when the channel has fewer than SHORTS_SAMPLE_MIN of them.
 */
export function shortsMedianViews(
  videos: (VideoEngagementInput & { durationSec?: number | null })[],
): { median: number; sample: number } | null {
  const shorts = newestShorts(videos);
  const result = medianViews(shorts);
  return result && result.sample >= SHORTS_SAMPLE_MIN ? result : null;
}

/** The newest SHORTS_SAMPLE_MAX Shorts among the given uploads (newest first). */
function newestShorts<T extends { durationSec?: number | null }>(videos: T[]): T[] {
  return videos.filter((v) => isLikelyShort(v.durationSec)).slice(0, SHORTS_SAMPLE_MAX);
}

/** Fewer views than this and there is no spread: two numbers are not a range. */
export const SPREAD_SAMPLE_MIN = 3;

/**
 * The middle half of a set of view counts: the 25th and 75th percentiles
 * (linear interpolation between the sorted values), so half of the recent
 * uploads landed inside it and one viral or failed upload does not stretch it.
 * The price-and-views forecast shows it as "expected views" (0060). Null with
 * fewer than SPREAD_SAMPLE_MIN known counts, never a made-up range.
 */
export function viewsSpread(values: readonly (number | null | undefined)[]): { low: number; high: number } | null {
  const sorted = values
    .filter((n): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0)
    .sort((a, b) => a - b);
  if (sorted.length < SPREAD_SAMPLE_MIN) return null;
  const at = (q: number) => {
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo));
  };
  return { low: at(0.25), high: at(0.75) };
}

/** The spread of the same Shorts shortsMedianViews takes its median from; null when that has none. */
export function shortsViewsSpread(
  videos: (VideoEngagementInput & { durationSec?: number | null })[],
): { low: number; high: number } | null {
  const shorts = newestShorts(videos);
  if (shorts.filter((v) => typeof v.viewCount === "number").length < SHORTS_SAMPLE_MIN) return null;
  return viewsSpread(shorts.map((v) => v.viewCount));
}

/**
 * Long videos and Shorts, told apart (2026-12-28). YouTube keeps two system
 * playlists beside a channel's uploads list ("UU…"): "UULF…" holds its long
 * videos only and "UUSH…" its Shorts only, the same lists the channel page's
 * Videos and Shorts tabs show. They are read with playlistItems.list like the
 * uploads list (1 quota unit each). They are not in YouTube's documentation,
 * so when neither can be read the old rule by length (isLikelyShort) is used.
 */
export const LONG_VIDEOS_PREFIX = "UULF";
export const SHORTS_PREFIX = "UUSH";

/** A channel id "UC…" to one of its system playlists ("UULF…", "UUSH…"); null for an id of another shape. */
export function systemPlaylistId(channelId: string, prefix: string): string | null {
  return /^UC[A-Za-z0-9_-]{20,}$/.test(channelId) ? prefix + channelId.slice(2) : null;
}

/**
 * One system playlist's read: the video ids newest first, "missing" when
 * YouTube answered 404 (a channel with no Short has no Shorts list), or null
 * on any other failure (quota, network).
 */
export type PlaylistRead = string[] | "missing" | null;

export type KindSplit<T> = {
  /** Newest long videos, at most RECENT_LONG_MAX. */
  long: T[];
  /** Newest Shorts, at most SHORTS_SAMPLE_MAX. */
  shorts: T[];
  /** "playlists" when YouTube's own lists told them apart, "length" for the fallback rule. */
  basis: "playlists" | "length";
};

/** The newest this many long videos give the long-video median, the same window as before. */
export const RECENT_LONG_MAX = 10;

/**
 * Splits the uploads into long videos and Shorts. `byId` holds the details of
 * every video read (uploads plus the two lists); `uploads` is the uploads list,
 * newest first. With at least one of the two lists read and neither failing
 * for another reason, the lists decide and a 404 counts as empty. Otherwise
 * the uploads are split by length: a Short is three minutes or less, a long
 * video longer than that (live streams and premieres, of zero length, in
 * neither).
 */
export function splitLongAndShorts<T extends { durationSec?: number | null }>(
  uploads: T[],
  byId: Map<string, T>,
  longList: PlaylistRead,
  shortsList: PlaylistRead,
): KindSplit<T> {
  const usable = longList !== null && shortsList !== null && (Array.isArray(longList) || Array.isArray(shortsList));
  if (usable) {
    const pick = (list: PlaylistRead, max: number) =>
      (Array.isArray(list) ? list : []).map((id) => byId.get(id)).filter((v): v is T => v !== undefined).slice(0, max);
    return { long: pick(longList, RECENT_LONG_MAX), shorts: pick(shortsList, SHORTS_SAMPLE_MAX), basis: "playlists" };
  }
  return {
    long: uploads
      .filter((v) => typeof v.durationSec === "number" && Number.isFinite(v.durationSec) && v.durationSec > SHORT_MAX_SECONDS)
      .slice(0, RECENT_LONG_MAX),
    shorts: newestShorts(uploads),
    basis: "length",
  };
}

/** Median views of Shorts already chosen (newest first), or null with fewer than SHORTS_SAMPLE_MIN. */
export function shortsMedianOf(shorts: VideoEngagementInput[]): { median: number; sample: number } | null {
  const result = medianViews(shorts);
  return result && result.sample >= SHORTS_SAMPLE_MIN ? result : null;
}
