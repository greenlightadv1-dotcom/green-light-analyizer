/**
 * What the channel-profile builder (ai/channel-profile.ts) is given about a
 * creator's own channel, and the small pure helpers that shape it. Kept free of
 * server imports so it is unit-tested directly, the way engagement.ts is.
 *
 * All of it is YouTube API data (CLAUDE.md §12, Developer Policies III.E.4): it
 * is read on demand, summarised, and never stored in this raw form. Only the
 * compact profile derived from it is, and that follows the 29-day rule.
 */

export type ChannelInputVideo = {
  title: string;
  tags: string[];
  viewCount: number | null;
  publishedAt: string | null;
  durationSec: number | null;
};

export type ChannelProfileInput = {
  title: string;
  description: string;
  country: string | null;
  defaultLanguage: string | null;
  /** Newest first, at most RECENT_FOR_PROFILE. */
  recent: ChannelInputVideo[];
  /** Highest views among the uploads fetched (the last 50), at most TOP_FOR_PROFILE. */
  top: ChannelInputVideo[];
};

export const RECENT_FOR_PROFILE = 30;
export const TOP_FOR_PROFILE = 8;

/** ISO 8601 duration ("PT1H2M3S", "PT45S", "P0D") to seconds; null when unreadable. */
export function parseIsoDuration(value: string | null | undefined): number | null {
  if (!value) return null;
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value.trim());
  if (!m) return null;
  const [, d, h, min, s] = m;
  const total = Number(d ?? 0) * 86_400 + Number(h ?? 0) * 3_600 + Number(min ?? 0) * 60 + Number(s ?? 0);
  return Number.isFinite(total) ? total : null;
}

/** Newest-first uploads to the recent list plus the top-by-views list. */
export function splitRecentAndTop(videos: ChannelInputVideo[]): { recent: ChannelInputVideo[]; top: ChannelInputVideo[] } {
  const recent = videos.slice(0, RECENT_FOR_PROFILE);
  const top = videos
    .filter((v) => typeof v.viewCount === "number")
    .sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0))
    .slice(0, TOP_FOR_PROFILE);
  return { recent, top };
}
