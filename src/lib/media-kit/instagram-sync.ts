import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { median } from "@/lib/connect/providers";
import * as instagram from "@/lib/oauth/instagram";

export type InstagramSyncResult = "synced" | "expired" | "no_account" | "no_response" | "not_saved";

/**
 * Followers, post count and the median views of recent posts, written beside
 * the creator's typed figures with stats_synced_at, the same columns the other
 * connected platforms use (pricing prefers them while fresh).
 */
export async function syncInstagramKit(creatorId: string): Promise<InstagramSyncResult> {
  const token = await instagram.getValidAccessToken(creatorId);
  if (!token) return "expired";

  const service = createAdminClient();
  const { data: connection } = await service
    .from("oauth_connections")
    .select("external_account_id")
    .eq("creator_id", creatorId)
    .eq("platform", "instagram")
    .maybeSingle();
  const igUserId = connection?.external_account_id;
  if (!igUserId) return "no_account";

  const [metrics, views] = await Promise.all([
    instagram.fetchBasicMetrics(token, igUserId),
    instagram.fetchRecentViews(token, igUserId),
  ]);
  if (!metrics) return "no_response";

  const now = new Date().toISOString();
  const middle = views ? median(views) : null;
  const { error } = await service
    .from("media_kits")
    .update({
      subscriber_count: metrics.followersCount,
      media_count: metrics.mediaCount,
      // A failed post list keeps the last figure; an empty one clears it.
      ...(views && { recent_median_views: middle, recent_views_sample: middle === null ? null : views.length }),
      stats_synced_at: now,
      last_synced_at: now,
    })
    .eq("creator_id", creatorId)
    .eq("platform", "instagram");
  return error ? "not_saved" : "synced";
}
