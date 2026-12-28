import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { cutoffDay } from "./growth";
import {
  fetchYoutubeChannelStats,
  type ChannelRef,
  type YoutubeChannelStats,
} from "@/lib/youtube/client";
import * as youtubeOAuth from "@/lib/oauth/youtube";
import { verifiedGeoUpdate } from "@/lib/oauth/youtube-geo";

/**
 * Writes one YouTube stats sync: the channel counts and engagement on the
 * kit, the recent-uploads set (0035), and the dated growth snapshot (0025).
 * Shared by the "Sync from YouTube" action and the automatic sync that runs
 * the moment a creator connects (so connecting is enough — they never type a
 * handle). Service-role throughout: subscriber_count and friends are withheld
 * from the creator's own column grant (§7.2). Every secondary write (videos,
 * snapshot) is best-effort and logged; only the main stats update decides ok.
 */
export async function persistYoutubeStats(
  mediaKitId: string,
  creatorId: string,
  stats: YoutubeChannelStats,
): Promise<{ ok: boolean }> {
  const service = createAdminClient();
  const now = new Date();
  const { error } = await service
    .from("media_kits")
    .update({
      subscriber_count: stats.subscriberCount,
      channel_view_count: stats.viewCount,
      media_count: stats.videoCount,
      ...(stats.engagementRate !== null && { engagement_rate: stats.engagementRate }),
      // Average views is derived, not typed: the median of the newest long
      // videos (robust to one viral video; Shorts have their own median since
      // 2026-12-28). A channel with no long video keeps the median of all its
      // recent uploads here, so a video deal is still priced on something.
      // Only overwritten when the API returned a sample, so a failed video
      // fetch never wipes a good value. It is YouTube API data, so
      // purge/stale cleanup clear it (youtube-freshness.ts).
      ...((stats.recentViews ?? stats.allViews) && { avg_views: (stats.recentViews ?? stats.allViews)!.median }),
      recent_median_views: stats.recentViews?.median ?? null,
      recent_views_sample: stats.recentViews?.sample ?? null,
      last_synced_at: now.toISOString(),
      youtube_stats_synced_at: now.toISOString(),
    })
    .eq("id", mediaKitId);
  if (error) {
    log.error("youtube.stats_not_saved", { media_kit_id: mediaKitId, error });
    return { ok: false };
  }

  // Shorts reach (0058), its own best-effort write: before 0058 is applied the
  // columns do not exist, and that must not fail the stats sync above.
  await service
    .from("media_kits")
    .update({ shorts_median_views: stats.shortsViews?.median ?? null, shorts_views_sample: stats.shortsViews?.sample ?? null })
    .eq("id", mediaKitId)
    .then(({ error: e }) => {
      if (e && e.code !== "42703" && e.code !== "PGRST204") log.warn("youtube.shorts_views_not_saved", { code: e.code });
    });

  // The forecast's view ranges (0060), likewise best-effort: a database
  // without 0060 keeps syncing, and the forecast shows the median alone.
  await service
    .from("media_kits")
    .update({
      recent_views_low: stats.recentSpread?.low ?? null,
      recent_views_high: stats.recentSpread?.high ?? null,
      shorts_views_low: stats.shortsSpread?.low ?? null,
      shorts_views_high: stats.shortsSpread?.high ?? null,
    })
    .eq("id", mediaKitId)
    .then(({ error: e }) => {
      if (e && e.code !== "42703" && e.code !== "PGRST204") log.warn("youtube.views_spread_not_saved", { code: e.code });
    });

  if (stats.videos) {
    const syncedAt = now.toISOString();
    const { error: delErr } = await service.from("media_kit_videos").delete().eq("media_kit_id", mediaKitId);
    if (delErr && delErr.code !== "42P01" && delErr.code !== "PGRST205") log.error("youtube.videos_replace_failed", { code: delErr.code });
    if (!delErr && stats.videos.length) {
      const { error: insErr } = await service.from("media_kit_videos").insert(
        stats.videos.map((v) => ({ ...v, media_kit_id: mediaKitId, creator_id: creatorId, platform: "youtube" as const, synced_at: syncedAt })),
      );
      if (insErr) log.error("youtube.videos_insert_failed", { code: insErr.code });
    }
    if (!delErr) {
      await service.from("media_kits").update({ recent_videos_complete: stats.videosComplete }).eq("id", mediaKitId).then(({ error: e }) => {
        if (e && e.code !== "42703" && e.code !== "PGRST204") log.warn("youtube.videos_complete_flag_failed", { code: e.code });
      });
    }
  }

  const today = now.toISOString().slice(0, 10);
  const { error: snapshotError } = await service.from("media_kit_snapshots").upsert(
    {
      media_kit_id: mediaKitId,
      creator_id: creatorId,
      platform: "youtube",
      source: "youtube_data_api",
      captured_on: today,
      captured_at: now.toISOString(),
      subscriber_count: stats.subscriberCount,
      channel_view_count: stats.viewCount,
      media_count: stats.videoCount,
    },
    { onConflict: "media_kit_id,captured_on" },
  );
  if (snapshotError) log.error("media_kit_snapshot.write_failed", { media_kit_id: mediaKitId, error: snapshotError });
  const { error: pruneError } = await service
    .from("media_kit_snapshots")
    .delete()
    .eq("media_kit_id", mediaKitId)
    .lt("captured_on", cutoffDay(now));
  if (pruneError) log.error("media_kit_snapshot.prune_failed", { media_kit_id: mediaKitId, error: pruneError });

  return { ok: true };
}

/**
 * Pull YouTube channel stats the instant a creator connects, so the Media Kit
 * already shows data when they land on it — no second click, no handle. The
 * channel id comes from the OAuth connection that was just saved. Entirely
 * best-effort: any failure is swallowed (logged inside the fetch/write), and
 * the creator can still press "Sync now". Never blocks or fails the connect.
 */
export async function autoSyncYoutubeOnConnect(creatorId: string, channelId: string): Promise<void> {
  try {
    const service = createAdminClient();
    const { data: kit } = await service
      .from("media_kits")
      .select("id")
      .eq("creator_id", creatorId)
      .eq("platform", "youtube")
      .maybeSingle();
    if (!kit) return;
    const ref: ChannelRef = { channelId };
    const stats = await fetchYoutubeChannelStats(ref);
    if (stats) await persistYoutubeStats(kit.id, creatorId, stats);
  } catch (error) {
    log.warn("youtube.auto_sync_on_connect_failed", { error });
  }
}

/**
 * Pull verified audience geography the instant a creator connects (§7.3), the
 * geography half of the connect-once flow. Best-effort and self-contained:
 * refreshes the token, queries the Analytics API, writes verified geography
 * only on a clean result. Never blocks or fails the connect.
 */
export async function autoSyncYoutubeGeoOnConnect(creatorId: string, channelId: string): Promise<void> {
  try {
    const accessToken = await youtubeOAuth.getValidAccessToken(creatorId);
    if (!accessToken) return;
    const result = await youtubeOAuth.fetchAudienceCountries(accessToken, channelId);
    const outcome = verifiedGeoUpdate(result);
    if (!outcome.update) return;
    const now = new Date().toISOString();
    await createAdminClient()
      .from("media_kits")
      .update({ ...outcome.update, last_synced_at: now, verified_geo_synced_at: now })
      .eq("creator_id", creatorId)
      .eq("platform", "youtube");
  } catch (error) {
    log.warn("youtube.auto_geo_sync_on_connect_failed", { error });
  }
}

/** A synced kit younger than this is not re-fetched by the daily refresh. */
const REFRESH_AFTER_MS = 2 * 86_400_000;

/**
 * Daily refresh of a connected creator's public stats (and so their average
 * views and growth snapshot) without them pressing anything. Skips a kit that
 * synced recently; best-effort, never throws. Returns true when it refreshed.
 */
export async function refreshYoutubeStatsForCreator(creatorId: string, now: Date = new Date()): Promise<boolean> {
  try {
    const service = createAdminClient();
    const { data: connection } = await service
      .from("oauth_connections")
      .select("external_account_id")
      .eq("creator_id", creatorId)
      .eq("platform", "youtube")
      .maybeSingle();
    const channelId = connection?.external_account_id;
    if (!channelId) return false;
    const { data: kit } = await service
      .from("media_kits")
      .select("id, youtube_stats_synced_at")
      .eq("creator_id", creatorId)
      .eq("platform", "youtube")
      .maybeSingle();
    if (!kit) return false;
    const last = kit.youtube_stats_synced_at ? Date.parse(kit.youtube_stats_synced_at) : Number.NaN;
    if (Number.isFinite(last) && now.getTime() - last < REFRESH_AFTER_MS) return false;
    const stats = await fetchYoutubeChannelStats({ channelId });
    if (!stats) return false;
    return (await persistYoutubeStats(kit.id, creatorId, stats)).ok;
  } catch (error) {
    log.warn("youtube.daily_refresh_failed", { creator_id: creatorId, error });
    return false;
  }
}
