import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { log } from "@/lib/log";
import { clearedChannelProfile, clearedShortsViews, clearedVerifiedGeo, clearedViewsSpread, clearedYouTubeStats, staleCleanupCutoff } from "@/lib/oauth/youtube-freshness";
import { getValidAccessToken } from "@/lib/oauth/youtube";
import { createAdminClient } from "@/lib/supabase/admin";
import { cutoffDay } from "@/lib/media-kit/growth";
import { refreshConnectedAccounts } from "@/lib/connect/refresh";
import { refreshYoutubeStatsForCreator } from "@/lib/media-kit/youtube-sync";

/**
 * Daily YouTube API data upkeep (G1), plus the daily count refresh of connected
 * Twitch/Kick/TikTok accounts (lib/connect/refresh.ts) — see lib/oauth/youtube-freshness.ts for
 * the policy text this implements.
 *
 * 1. Deletes verified geography older than STALE_CLEANUP_AFTER_MS (or with no
 *    sync time at all) from YouTube media kits. Only those columns.
 *    The same for the public stats the API-key sync writes (subscriber,
 *    view and video counts) — only those three columns.
 * 2. Re-confirms each stored YouTube token: getValidAccessToken refreshes an
 *    expired one, and a refresh Google answers with invalid_grant deletes that
 *    creator's token and verified geography. Any other failure (5xx, timeout,
 *    missing config) deletes nothing.
 *
 * Called by Vercel Cron (vercel.json) with `Authorization: Bearer
 * $CRON_SECRET`; without CRON_SECRET configured it refuses every request.
 * Excluded from the session proxy (proxy.ts) the same way webhooks are.
 */

export const maxDuration = 60;

/** Bounded per run; a daily run covers far more than the current creator count. */
const MAX_TOKEN_CHECKS = 200;
const TOKEN_CHECK_BUDGET_MS = 45_000;

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const started = Date.now();
  const service = createAdminClient();
  const cutoff = staleCleanupCutoff(new Date(started));

  const { data: cleared, error: clearError } = await service
    .from("media_kits")
    .update(clearedVerifiedGeo({ disconnect: false }))
    .eq("platform", "youtube")
    .eq("audience_verified", true)
    .or(`verified_geo_synced_at.is.null,verified_geo_synced_at.lt.${cutoff}`)
    .select("id");
  if (clearError) log.error("youtube_freshness.stale_clear_failed", { error: clearError });

  // Average views is the synced median once a kit has synced stats, so it ages
  // out with them. Only rows with a stats timestamp: a never-synced kit's
  // avg_views is the creator's own typing and is left alone. Must run before
  // the stats clear below, which nulls the timestamp.
  const { error: viewsError } = await service
    .from("media_kits")
    .update({ avg_views: null })
    .eq("platform", "youtube")
    .lt("youtube_stats_synced_at", cutoff);
  if (viewsError) log.error("youtube_freshness.views_clear_failed", { error: viewsError });

  // Public YouTube stats from the API-key sync: same 30-day rule. Only the
  // columns that sync alone writes are cleared (0023), never creator input.
  const { data: statsCleared, error: statsError } = await service
    .from("media_kits")
    .update(clearedYouTubeStats())
    .eq("platform", "youtube")
    // A single .or(): already-empty rows simply stay empty.
    .or(`youtube_stats_synced_at.is.null,youtube_stats_synced_at.lt.${cutoff}`)
    .select("id");
  if (statsError) log.error("youtube_freshness.stats_clear_failed", { error: statsError });

  // The Shorts reach (0058) ages out with the stats it was synced with. Its
  // own update, so a database without 0058 cannot stop the clean-up above.
  const { error: shortsError } = await service
    .from("media_kits")
    .update(clearedShortsViews())
    .eq("platform", "youtube")
    .or(`youtube_stats_synced_at.is.null,youtube_stats_synced_at.lt.${cutoff}`);
  if (shortsError && shortsError.code !== "42703" && shortsError.code !== "PGRST204") log.error("youtube_freshness.shorts_clear_failed", { error: shortsError });

  // The forecast's view ranges (0060), from the same data; same pattern.
  const { error: spreadError } = await service
    .from("media_kits")
    .update(clearedViewsSpread())
    .eq("platform", "youtube")
    .or(`youtube_stats_synced_at.is.null,youtube_stats_synced_at.lt.${cutoff}`);
  if (spreadError && spreadError.code !== "42703" && spreadError.code !== "PGRST204") log.error("youtube_freshness.spread_clear_failed", { error: spreadError });

  // The channel profile (0046) is derived from the same data and is rebuilt
  // weekly, so one older than the cutoff means its rebuilds have been failing:
  // clear it (and the ideas built on it) rather than let it outlive the rule.
  const { error: profileError } = await service
    .from("media_kits")
    .update(clearedChannelProfile())
    .eq("platform", "youtube")
    .lt("channel_profile_updated_at", cutoff);
  if (profileError && profileError.code !== "42703" && profileError.code !== "PGRST204") log.error("youtube_freshness.profile_clear_failed", { error: profileError });

  // Growth snapshots (0025) hold the same Non-Authorized YouTube statistics,
  // so they follow the same rule: nothing older than 29 days is kept.
  const { data: snapshotsDeleted, error: snapshotError } = await service
    .from("media_kit_snapshots")
    .delete()
    .lt("captured_on", cutoffDay(new Date()))
    .select("id");
  if (snapshotError) log.error("youtube_freshness.snapshot_prune_failed", { error: snapshotError });

  // Recent uploads (0035): the same Non-Authorized statistics, same rule.
  const { data: videosDeleted, error: videoError } = await service
    .from("media_kit_videos")
    .delete()
    .lt("synced_at", cutoff)
    .select("id");
  if (videoError && videoError.code !== "42P01" && videoError.code !== "PGRST205") log.error("youtube_freshness.videos_prune_failed", { error: videoError });

  const { data: connections, error: listError } = await service
    .from("oauth_connections")
    .select("creator_id")
    .eq("platform", "youtube")
    .order("updated_at", { ascending: true })
    .limit(MAX_TOKEN_CHECKS);
  if (listError) log.error("youtube_freshness.list_failed", { error: listError });

  let checked = 0;
  let unavailable = 0;
  let refreshed = 0;
  for (const connection of connections ?? []) {
    if (Date.now() - started > TOKEN_CHECK_BUDGET_MS) break;
    const token = await getValidAccessToken(connection.creator_id);
    checked++;
    if (!token) {
      unavailable++;
      continue;
    }
    // Connected and still authorised: keep their stats (and average views)
    // current so nothing depends on them pressing Sync.
    if (await refreshYoutubeStatsForCreator(connection.creator_id)) refreshed++;
  }

  // Twitch / Kick / TikTok counts: same upkeep, run in the remaining time of
  // this job (Hobby plans cap the number of crons, so it shares this one).
  const connected = await refreshConnectedAccounts(started + 55_000);

  const summary = {
    connected_refreshed: connected.refreshed,
    connected_skipped: connected.skipped,
    stale_kits_cleared: cleared?.length ?? 0,
    stale_stats_cleared: statsCleared?.length ?? 0,
    snapshots_deleted: snapshotsDeleted?.length ?? 0,
    videos_deleted: videosDeleted?.length ?? 0,
    stats_refreshed: refreshed,
    tokens_checked: checked,
    tokens_unavailable: unavailable,
    tokens_pending: Math.max((connections?.length ?? 0) - checked, 0),
  };
  log.info("youtube_freshness.run", summary);
  return NextResponse.json(summary);
}
