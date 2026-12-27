import "server-only";

import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { cutoffDay } from "@/lib/media-kit/growth";
import type { AccountStats, ConnectPlatform } from "./providers";

/**
 * Writes a connected account's counts into its media kit (service role: the
 * synced columns are withheld from `authenticated`, 0014/0042).
 *
 * subscriber_count, media_count and recent_median_views only ever come from
 * here for these platforms, and stats_synced_at says when. The creator's own
 * typed fields (avg_views, category, declared countries) are left alone: the
 * synced numbers sit beside them, labelled, rather than overwriting them.
 */

const SNAPSHOT_SOURCE: Record<ConnectPlatform, "twitch_helix_api" | "kick_public_api" | "tiktok_display_api" | "facebook_graph_api"> = {
  twitch: "twitch_helix_api",
  kick: "kick_public_api",
  tiktok: "tiktok_display_api",
  facebook: "facebook_graph_api",
};

/**
 * Another Green Light account already connected to the same platform account.
 * One Twitch channel must not back two creators' media kits.
 */
export async function connectedElsewhere(
  platform: ConnectPlatform,
  externalId: string,
  creatorId: string,
): Promise<boolean> {
  const service = createAdminClient();
  const { data, error } = await service
    .from("oauth_connections")
    .select("creator_id")
    .eq("platform", platform)
    .eq("external_account_id", externalId)
    .neq("creator_id", creatorId)
    .limit(1);
  if (error) {
    // Fail closed: an unanswerable duplicate check refuses the connection.
    log.error("connect.duplicate_check_failed", { platform, error });
    return true;
  }
  return (data ?? []).length > 0;
}

export async function writeAccountStats(
  creatorId: string,
  platform: ConnectPlatform,
  stats: AccountStats,
): Promise<boolean> {
  const service = createAdminClient();
  const now = new Date().toISOString();

  const { data: kit, error } = await service
    .from("media_kits")
    .upsert(
      {
        creator_id: creatorId,
        platform,
        platform_handle: stats.handle,
        subscriber_count: stats.followers,
        media_count: stats.mediaCount,
        recent_median_views: stats.recentViews?.median ?? null,
        recent_views_sample: stats.recentViews?.sample ?? null,
        stats_synced_at: now,
        last_synced_at: now,
      },
      { onConflict: "creator_id,platform" },
    )
    .select("id")
    .single();

  if (error || !kit) {
    log.error("connect.kit_write_failed", { platform, error });
    return false;
  }

  if (platform === "kick") await writeKickExtras(kit.id, stats, now);

  // The forecast's view range (0060), its own best-effort write so a database
  // without 0060 never fails the connection or the sync.
  const { error: spreadError } = await service
    .from("media_kits")
    .update({ recent_views_low: stats.recentSpread?.low ?? null, recent_views_high: stats.recentSpread?.high ?? null })
    .eq("id", kit.id);
  if (spreadError && spreadError.code !== "42703" && spreadError.code !== "PGRST204") {
    log.warn("connect.views_spread_not_saved", { platform, code: spreadError.code });
  }

  // Growth history (0025): one snapshot per kit per UTC day, only when there
  // is a count to record. A failure here never fails the connection.
  if (stats.followers !== null || stats.mediaCount !== null) {
    const { error: snapshotError } = await service.from("media_kit_snapshots").upsert(
      {
        media_kit_id: kit.id,
        creator_id: creatorId,
        platform,
        source: SNAPSHOT_SOURCE[platform],
        captured_on: now.slice(0, 10),
        captured_at: now,
        subscriber_count: stats.followers,
        channel_view_count: null,
        media_count: stats.mediaCount,
      },
      { onConflict: "media_kit_id,captured_on" },
    );
    if (snapshotError) log.error("media_kit_snapshot.write_failed", { media_kit_id: kit.id, error: snapshotError });
    await service.from("media_kit_snapshots").delete().eq("media_kit_id", kit.id).lt("captured_on", cutoffDay(new Date()));
  }
  return true;
}

/**
 * Kick's subscribers and live state (official API) and its public-page
 * follower count (0051), in their own write so that a database without 0051
 * yet, or any other failure here, never fails the connection or the sync.
 * A follower read that failed this time keeps the last good count and date.
 */
async function writeKickExtras(kitId: string, stats: AccountStats, now: string): Promise<void> {
  const k = stats.kick;
  const row: {
    paid_subscriber_count: number | null;
    gifted_subscriber_count: number | null;
    live_now: boolean | null;
    live_viewer_count: number | null;
    live_title: string | null;
    live_category: string | null;
    public_follower_count?: number;
    public_follower_count_at?: string;
  } = {
    paid_subscriber_count: k?.subscribers ?? null,
    gifted_subscriber_count: k?.giftedSubscribers ?? null,
    live_now: k?.live ?? null,
    live_viewer_count: k?.liveViewers ?? null,
    live_title: k?.liveTitle ?? null,
    live_category: k?.category ?? null,
  };
  if (stats.publicFollowers !== null && stats.publicFollowers !== undefined) {
    row.public_follower_count = stats.publicFollowers;
    row.public_follower_count_at = now;
  }
  const { error } = await createAdminClient().from("media_kits").update(row).eq("id", kitId);
  if (error) log.warn("connect.kick_extras_write_failed", { error });
}

/** Disconnecting removes the synced counts too: they were only true while connected. */
export async function clearAccountStats(creatorId: string, platform: ConnectPlatform | "instagram"): Promise<void> {
  const service = createAdminClient();
  const { error } = await service
    .from("media_kits")
    .update({
      subscriber_count: null,
      media_count: null,
      recent_median_views: null,
      recent_views_sample: null,
      stats_synced_at: null,
    })
    .eq("creator_id", creatorId)
    .eq("platform", platform);
  if (error) log.error("connect.kit_clear_failed", { platform, error });

  // 0060's range goes with the median it describes; best-effort, like its write.
  await service
    .from("media_kits")
    .update({ recent_views_low: null, recent_views_high: null })
    .eq("creator_id", creatorId)
    .eq("platform", platform)
    .then(({ error: e }) => {
      if (e && e.code !== "42703" && e.code !== "PGRST204") log.warn("connect.views_spread_clear_failed", { platform, code: e.code });
    });

  if (platform === "kick") {
    const { error: extrasError } = await service
      .from("media_kits")
      .update({
        paid_subscriber_count: null,
        gifted_subscriber_count: null,
        live_now: null,
        live_viewer_count: null,
        live_title: null,
        live_category: null,
        public_follower_count: null,
        public_follower_count_at: null,
      })
      .eq("creator_id", creatorId)
      .eq("platform", platform);
    if (extrasError) log.warn("connect.kick_extras_clear_failed", { error: extrasError });
  }
}
