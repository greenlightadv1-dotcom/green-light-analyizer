import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

/**
 * Deletes the G room's stored per-video views for one platform (0067), on
 * disconnect and when a grant is revoked (CLAUDE.md §50, §12). Before 0067 is
 * applied the table does not exist, which is not an error.
 */
export async function purgeVideoCurves(creatorId: string, platform: "youtube" | "tiktok" | "twitch"): Promise<void> {
  const { error } = await createAdminClient().from("video_daily_views").delete().eq("user_id", creatorId).eq("platform", platform);
  if (error && error.code !== "42P01" && error.code !== "PGRST205") {
    log.error("g_room.purge_failed", { creator_id: creatorId, platform, error });
  }
}
