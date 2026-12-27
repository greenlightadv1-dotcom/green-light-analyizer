import "server-only";

import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { accountConnectAvailable } from "@/lib/media-kit/platforms";
import { CONNECT_PLATFORMS, isConnectPlatform } from "./providers";
import { credentials, fetchAccountStats, validAccessToken } from "./server";
import { writeAccountStats } from "./kit";
import { syncInstagramKit } from "@/lib/media-kit/instagram-sync";

/** A kit synced more recently than this is left alone by the daily refresh. */
const REFRESH_AFTER_MS = 2 * 86_400_000;

/**
 * Daily upkeep for connected Instagram, Facebook, Twitch, Kick and TikTok accounts (0042): the same
 * read "Sync now" does, run for every connection whose counts are over two days
 * old, so follower counts and growth snapshots stay current without the creator
 * pressing anything. Best-effort and bounded by `deadlineAt`: a connection whose
 * token cannot be refreshed, or whose account changed, is skipped (the creator
 * sees "reconnect" when they open the Media Kit), never deleted here.
 */
export async function refreshConnectedAccounts(deadlineAt: number): Promise<{ refreshed: number; skipped: number }> {
  let refreshed = 0;
  let skipped = 0;
  try {
    const service = createAdminClient();
    const { data: connections, error } = await service
      .from("oauth_connections")
      .select("creator_id, platform")
      .in("platform", [...CONNECT_PLATFORMS, "instagram"])
      .order("updated_at", { ascending: true })
      .limit(200);
    if (error) {
      log.error("connect.refresh_list_failed", { error });
      return { refreshed, skipped };
    }

    for (const c of connections ?? []) {
      if (Date.now() > deadlineAt) break;
      const p = c.platform;
      if (p !== "instagram" && !(isConnectPlatform(p) && accountConnectAvailable(p))) continue;

      const { data: kit } = await service
        .from("media_kits")
        .select("stats_synced_at")
        .eq("creator_id", c.creator_id)
        .eq("platform", p)
        .maybeSingle();
      const last = kit?.stats_synced_at ? Date.parse(kit.stats_synced_at) : Number.NaN;
      if (Number.isFinite(last) && Date.now() - last < REFRESH_AFTER_MS) continue;

      if (p === "instagram") {
        if ((await syncInstagramKit(c.creator_id)) === "synced") refreshed++;
        else skipped++;
        continue;
      }
      if (!isConnectPlatform(p)) continue;

      const creds = credentials(p);
      const access = creds ? await validAccessToken(c.creator_id, p, creds) : null;
      const stats = creds && access ? await fetchAccountStats(p, access.token, creds) : null;
      if (!creds || !access || !stats || (access.externalId && stats.externalId !== access.externalId)) {
        skipped++;
        continue;
      }
      if (await writeAccountStats(c.creator_id, p, stats)) refreshed++;
      else skipped++;
    }
  } catch (error) {
    log.warn("connect.refresh_failed", { error });
  }
  return { refreshed, skipped };
}
