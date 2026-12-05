import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { fetchYoutubeChannelProfileInput } from "@/lib/youtube/client";
import { buildChannelProfile, isProfileDue, parseChannelProfile } from "@/lib/ai/channel-profile";

/**
 * Builds and stores the creator's YouTube channel profile (0046): read the
 * channel and its newest uploads, summarise them once, keep the compact
 * result on the YouTube kit. Used when a creator connects YouTube and by the
 * daily idea run when the stored profile is over a week old.
 *
 * Best-effort and never throws. A failed build leaves any existing profile in
 * place; the profile follows the same 29-day rule as every other stored YouTube
 * value (youtube-freshness.ts), so a stale one is cleared rather than reused.
 */

export type ProfileBuildResult = "built" | "not_due" | "no_kit" | "no_channel" | "no_input" | "ai_failed" | "save_failed";

export async function buildAndStoreChannelProfile(
  creatorId: string,
  options: { channelId?: string; force?: boolean; deadlineAt?: number; now?: Date } = {},
): Promise<ProfileBuildResult> {
  try {
    const service = createAdminClient();
    const { data: kit, error: kitError } = await service
      .from("media_kits")
      .select("id, channel_profile, channel_profile_updated_at")
      .eq("creator_id", creatorId)
      .eq("platform", "youtube")
      .maybeSingle();
    // 42703 / PGRST204: migration 0046 is not applied yet. Nothing to build into.
    if (kitError) {
      if (kitError.code !== "42703" && kitError.code !== "PGRST204") log.warn("channel_profile.kit_read_failed", { creator_id: creatorId, code: kitError.code });
      return "no_kit";
    }
    if (!kit) return "no_kit";

    const hasUsable = parseChannelProfile(kit.channel_profile) !== null;
    if (!options.force && hasUsable && !isProfileDue(kit.channel_profile_updated_at, options.now)) return "not_due";

    let channelId = options.channelId;
    if (!channelId) {
      const { data: connection } = await service
        .from("oauth_connections")
        .select("external_account_id")
        .eq("creator_id", creatorId)
        .eq("platform", "youtube")
        .maybeSingle();
      channelId = connection?.external_account_id ?? undefined;
    }
    if (!channelId) return "no_channel";

    const input = await fetchYoutubeChannelProfileInput({ channelId });
    if (!input) return "no_input";

    const profile = await buildChannelProfile(input, { deadlineAt: options.deadlineAt });
    if (!profile) return "ai_failed";

    const { error } = await service
      .from("media_kits")
      .update({ channel_profile: profile, channel_profile_updated_at: (options.now ?? new Date()).toISOString() })
      .eq("id", kit.id);
    if (error) {
      log.error("channel_profile.save_failed", { creator_id: creatorId, code: error.code });
      return "save_failed";
    }
    return "built";
  } catch (error) {
    log.warn("channel_profile.build_failed", { creator_id: creatorId, error });
    return "ai_failed";
  }
}

/** Runs right after a creator connects YouTube, outside the redirect (see the OAuth callback). */
export async function autoBuildChannelProfileOnConnect(creatorId: string, channelId: string): Promise<void> {
  const result = await buildAndStoreChannelProfile(creatorId, { channelId, force: true, deadlineAt: Date.now() + 25_000 });
  log.info("channel_profile.on_connect", { creator_id: creatorId, result });
}
