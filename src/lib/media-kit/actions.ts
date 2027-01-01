"use server";

import { maskSensitiveData } from "@/lib/mask";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { CREATOR_ONLY_ERROR, canUseCreatorFeatures } from "@/lib/access";
import { toHandle } from "@/lib/alias";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchYoutubeChannelStats, fetchYoutubeRecentVideos, type ChannelRef } from "@/lib/youtube/client";
import { persistYoutubeStats } from "./youtube-sync";
import { syncInstagramKit } from "./instagram-sync";
import { clearAccountStats } from "@/lib/connect/kit";
import { parsePlatformHandle, isYoutubeChannelId } from "./handle";
import { deleteOAuthConnection } from "@/lib/oauth/tokens";
import * as youtubeOAuth from "@/lib/oauth/youtube";
import * as instagramOAuth from "@/lib/oauth/instagram";
import { verifiedGeoUpdate } from "@/lib/oauth/youtube-geo";
import { youtubeSyncScopeError } from "@/lib/oauth/youtube-scopes";
import { clearedVerifiedGeo } from "@/lib/oauth/youtube-freshness";
import { log } from "@/lib/log";
import { detectNiche as detectNicheWithAi } from "@/lib/ai/niche";
import { summarizeAudienceComments, type AudienceSummary } from "@/lib/ai/audience-comments";
import { MIN_COMMENTS_FOR_SUMMARY } from "@/lib/oauth/instagram-comments";
import { consumeRateLimit } from "@/lib/rate-limit";
import type { CountryShare, Database, Platform, SocialLinks } from "@/lib/types/database";
import { parseCountryShares } from "./countries";
import { normalizeSocial } from "./social-url";
import { stripContact } from "./public-kit";
import { MAX_CONNECTIONS, PLATFORMS, canAddConnection } from "./platforms";
import { isRealOAuthPlatform } from "@/lib/oauth/platforms";
import { formHasRateCard, readFollowerForm, readRateCardForm } from "@/lib/deals/rate-card";

export type MediaKitState = {
  error: string | null;
  savedPlatform: Platform | null;
};

function num(formData: FormData, key: string): number | null {
  const raw = String(formData.get(key) ?? "").trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Create or update the caller's kit for one platform (§7.1).
 *
 * Deliberately uses the *user's* Supabase client rather than the service role.
 * Everything written here is self-reported data a creator is entitled to
 * change, so it should travel the same path a creator's browser would and be
 * governed by the same RLS policies and column grants. If this ever tries to
 * write verified_top_countries or audience_verified, the database rejects it —
 * which is the point (§7.2).
 */
export async function saveMediaKit(
  _prev: MediaKitState,
  formData: FormData,
): Promise<MediaKitState> {
  const profile = await requireProfile();
  // Creator-only on the server, not just hidden in the nav (lib/access.ts).
  if (!canUseCreatorFeatures(profile.role)) return { error: CREATOR_ONLY_ERROR, savedPlatform: null };

  const platform = String(formData.get("platform") ?? "") as Platform;
  if (!PLATFORMS.includes(platform)) {
    return { error: "Unknown platform.", savedPlatform: null };
  }

  const parsed = parseCountryShares(
    String(formData.get("declared_top_countries") ?? ""),
  );
  if (!parsed.ok) {
    return { error: parsed.error, savedPlatform: null };
  }

  const engagement = num(formData, "engagement_rate");
  if (engagement !== null && engagement > 100) {
    return { error: "Engagement rate is a percentage.", savedPlatform: null };
  }

  // The creator's own prices (0052). Read before anything is written, so a
  // typo stops the whole save rather than half of it.
  const rateCard = formHasRateCard((name) => formData.has(name))
    ? readRateCardForm((name) => formData.get(name))
    : null;
  if (rateCard && !rateCard.ok) {
    return { error: rateCard.error, savedPlatform: null };
  }

  // The typed follower count (0053), only on a platform whose card shows the
  // field (no synced count). Read before anything is written.
  const followers = formData.has("declared_follower_count")
    ? readFollowerForm(formData.get("declared_follower_count"))
    : null;
  if (followers && !followers.ok) {
    return { error: followers.error, savedPlatform: null };
  }

  const supabase = await createClient();

  // Connection ceiling. Editing an existing kit is always allowed — the limit
  // is on how many platforms are connected, not on correcting data already
  // entered.
  const { data: existing } = await supabase
    .from("media_kits")
    .select("id, platform")
    .eq("creator_id", profile.id);

  const isNew = !existing?.some((k) => k.platform === platform);
  // One ceiling for every creator, whatever plan value is stored: the
  // platforms the schema supports (platforms.ts).
  if (isNew && !canAddConnection(existing?.length ?? 0)) {
    return {
      error: `The Creator Plan covers ${MAX_CONNECTIONS} platform connections, and they are all in use.`,
      savedPlatform: null,
    };
  }

  // The creator's own fields. Kept apart from creator_id and platform: those
  // two say *which* kit this is and are never changed by an edit.
  // Only what the form sent is written: a field the card hides (the handle of
  // a connected account, the countries a verified connection provides) is
  // left as it is, never cleared.
  const fields = {
    ...(formData.has("platform_handle") && {
      platform_handle: parsePlatformHandle(platform, String(formData.get("platform_handle") ?? "")) || null,
    }),
    // Absent for a connected YouTube channel (the field is hidden and the
    // value is synced), so an edit never overwrites the synced median.
    ...(formData.has("avg_views") && { avg_views: num(formData, "avg_views") }),
    avg_ccv: num(formData, "avg_ccv"),
    // Absent for a synced YouTube channel (hidden like avg_views), so a
    // save never overwrites the synced engagement.
    ...(formData.has("engagement_rate") && { engagement_rate: engagement }),
    content_category:
      String(formData.get("content_category") ?? "").trim() || null,
    content_language:
      String(formData.get("content_language") ?? "").trim() || null,
    ...(formData.has("declared_top_countries") && {
      declared_top_countries: parsed.value.length ? parsed.value : null,
    }),
  };

  // An existing kit is updated, a new one inserted. Not an upsert: PostgREST
  // turns an upsert into INSERT … ON CONFLICT DO UPDATE SET for every column
  // sent, creator_id and platform included, and `authenticated` holds no
  // UPDATE grant on those two (0003), so every save of an existing kit was
  // refused with "permission denied for table media_kits".
  let error: unknown = null;
  if (isNew) {
    ({ error } = await supabase
      .from("media_kits")
      .insert({ creator_id: profile.id, platform, ...fields }));
  } else {
    const { data: updated, error: updateError } = await supabase
      .from("media_kits")
      .update(fields)
      .eq("creator_id", profile.id)
      .eq("platform", platform)
      .select("id");
    // No row back means nothing was written (RLS), which is a failed save too.
    error = updateError ?? (updated?.length ? null : "no row updated");
  }

  if (error) {
    log.warn("media_kit.not_saved", { error });
    return {
      error: "actionErrors.notSaved",
      savedPlatform: null,
    };
  }

  // Saved separately from the kit, so that until migration 0052 is applied
  // the rest of the media kit still saves; only the prices wait.
  const pricesTouched =
    rateCard?.ok && (Object.keys(rateCard.value).length > 0 || formData.get("rate_card_had") === "1");
  if (rateCard?.ok && pricesTouched) {
    const { error: rateError } = await supabase
      .from("media_kits")
      .update({ rate_card: Object.keys(rateCard.value).length ? rateCard.value : null })
      .eq("creator_id", profile.id)
      .eq("platform", platform);
    if (rateError) {
      log.warn("media_kit.rate_card_not_saved", { error: rateError });
      revalidatePath("/media-kit");
      return { error: "rateCard.notSavedYet", savedPlatform: null };
    }
  }

  // Saved separately too, so that until 0053 is applied the rest still saves.
  // Only when there is something to write or clear, so a blank field writes nothing (and works before 0053).
  if (followers?.ok && (followers.value !== null || formData.get("followers_had") === "1")) {
    const { error: followersError } = await supabase
      .from("media_kits")
      .update({ declared_follower_count: followers.value })
      .eq("creator_id", profile.id)
      .eq("platform", platform);
    if (followersError) {
      log.warn("media_kit.followers_not_saved", { error: followersError });
      revalidatePath("/media-kit");
      return { error: "rateCard.followersNotSavedYet", savedPlatform: null };
    }
  }

  revalidatePath("/media-kit");
  revalidatePath("/analyzer");
  revalidatePath("/discover");
  return { error: null, savedPlatform: platform };
}

/**
 * Disconnect an analytics connection — CLAUDE.md §12.
 *
 * "Disconnecting must immediately set audience_verified = false and clear
 *  verified_top_countries."
 *
 * Immediately, in one statement, not on the next sync. A creator who revokes
 * consent and still sees a verified badge on their profile has been told a lie
 * about their own data, and a sponsor reading it has been told one too.
 *
 * Runs as service_role because those three columns are withheld from
 * `authenticated` by design — the same grant that stops a creator *setting*
 * the badge also stops them clearing it, so the server does both.
 *
 * Also deletes the stored OAuth tokens (oauth_connections) for youtube/
 * instagram, if any — the point of disconnecting is that the platform no
 * longer has standing access, so the credential that would grant it again on
 * the next sync has to go too, not just the badge on this record.
 */
export async function disconnectAnalytics(formData: FormData): Promise<void> {
  const profile = await requireProfile();
  // Creator-only on the server, not just hidden in the nav (lib/access.ts).
  if (!canUseCreatorFeatures(profile.role)) return;

  const platform = String(formData.get("platform") ?? "") as Platform;
  if (!PLATFORMS.includes(platform)) return;

  const service = createAdminClient();
  if (platform === "youtube") {
    // Every piece of YouTube API data, not just the badge (Privacy §5).
    await youtubeOAuth.purgeYouTubeData(profile.id);
  } else {
    await service
      .from("media_kits")
      .update({
        ...clearedVerifiedGeo({ disconnect: true }),
        last_synced_at: new Date().toISOString(),
      })
      .eq("creator_id", profile.id)
      .eq("platform", platform);

    // Synced counts were only true while connected.
    if (platform === "instagram") await clearAccountStats(profile.id, platform);

    if (isRealOAuthPlatform(platform)) {
      await deleteOAuthConnection(profile.id, platform);
    }
  }

  revalidatePath("/media-kit");
  revalidatePath("/analyzer");
  // Settings owns the connect/sync/disconnect controls now, so its
  // cached render of the same state has to go with them.
  revalidatePath("/settings");
}

export type SyncVerifiedGeoState = {
  error: string | null;
  synced: boolean;
};

/**
 * "Sync verified geography" — pulls audience-country data through an
 * already-established youtube/instagram OAuth connection and writes it into
 * verified_top_countries + audience_verified (§7.2). Distinct from
 * syncYoutubeStats below: that one is public channel-level stats via an API
 * key, this one is per-viewer audience geography that only exists behind
 * OAuth consent.
 */
export async function syncVerifiedGeo(
  _prev: SyncVerifiedGeoState,
  formData: FormData,
): Promise<SyncVerifiedGeoState> {
  const profile = await requireProfile();
  // Creator-only on the server, not just hidden in the nav (lib/access.ts).
  if (!canUseCreatorFeatures(profile.role)) return { error: CREATOR_ONLY_ERROR, synced: false };

  const platform = String(formData.get("platform") ?? "");
  if (!isRealOAuthPlatform(platform)) {
    return { error: "Unsupported platform.", synced: false };
  }

  const service = createAdminClient();
  const { data: connection } = await service
    .from("oauth_connections")
    .select("external_account_id, scope")
    .eq("creator_id", profile.id)
    .eq("platform", platform)
    .maybeSingle();

  // A stored YouTube connection without both required scopes cannot sync;
  // say so before refreshing or calling Google (youtube-scopes.ts). A missing
  // connection falls through to the existing messages below.
  if (platform === "youtube" && connection) {
    const scopeError = youtubeSyncScopeError(connection.scope);
    if (scopeError) return { error: scopeError, synced: false };
  }

  // A token refresh and an Analytics query per press, against shared quota.
  const limit = await consumeRateLimit("platform_sync", profile.id);
  if (!limit.allowed) return { error: limit.message, synced: false };

  const accessToken =
    platform === "youtube"
      ? await youtubeOAuth.getValidAccessToken(profile.id)
      : await instagramOAuth.getValidAccessToken(profile.id);

  if (!accessToken) {
    return {
      error: "Your connection has expired or is missing — reconnect above.",
      synced: false,
    };
  }

  if (!connection?.external_account_id) {
    return { error: "Reconnect above to sync.", synced: false };
  }

  let verified: { verified_top_countries: CountryShare[]; audience_verified: true };

  if (platform === "youtube") {
    // An explicit result: a failed, malformed or empty answer can only ever
    // produce an error here, never a verified update (youtube-geo.ts).
    const result = await youtubeOAuth.fetchAudienceCountries(
      accessToken,
      connection.external_account_id,
    );
    const outcome = verifiedGeoUpdate(result);
    if (!outcome.update) {
      if (!result.ok) {
        log.warn("youtube_geo.sync_failed", {
          reason: result.reason,
          status: result.status ?? null,
        });
      }
      return { error: outcome.error, synced: false };
    }
    verified = outcome.update;
  } else {
    const countries = await instagramOAuth.fetchAudienceCountries(
      accessToken,
      connection.external_account_id,
    );
    if (!countries) {
      return {
      error: "actionErrors.instagramNoResponse",
      synced: false,
    };
    }
    verified = { verified_top_countries: countries, audience_verified: true };
  }

  const { error } = await service
    .from("media_kits")
    .update({
      ...verified,
      last_synced_at: new Date().toISOString(),
      // The freshness clock for verified geography (0023, G1).
      verified_geo_synced_at: new Date().toISOString(),
    })
    .eq("creator_id", profile.id)
    .eq("platform", platform);

  if (error) {
    return {
      error: "actionErrors.geoFetchedNotSaved",
      synced: false,
    };
  }

  revalidatePath("/media-kit");
  revalidatePath("/analyzer");
  // Settings owns the connect/sync/disconnect controls now, so its
  // cached render of the same state has to go with them.
  revalidatePath("/settings");
  return { error: null, synced: true };
}

export type SyncYoutubeState = {
  error: string | null;
  synced: boolean;
};


/**
 * How to locate a creator's YouTube channel for a stats/niche sync. Once the
 * creator has connected YouTube, the OAuth flow already resolved and stored
 * their channel id (oauth_connections.external_account_id), so they never
 * have to type a handle — the connect-once flow. A still-unconnected creator
 * falls back to the handle they typed. Returns null only when neither exists.
 */
async function youtubeChannelRef(
  creatorId: string,
  platformHandle: string | null,
): Promise<ChannelRef | null> {
  const service = createAdminClient();
  const { data: connection } = await service
    .from("oauth_connections")
    .select("external_account_id")
    .eq("creator_id", creatorId)
    .eq("platform", "youtube")
    .maybeSingle();
  if (connection?.external_account_id) return { channelId: connection.external_account_id };
  // A creator who pasted a youtube.com/channel/UC… link stored the channel id
  // itself (handle.ts); use it directly rather than as a handle lookup.
  if (isYoutubeChannelId(platformHandle)) return { channelId: platformHandle! };
  if (platformHandle) return { handle: platformHandle };
  return null;
}

/**
 * "Sync from YouTube" — channel-level stats via the YouTube Data API v3
 * (§9), distinct from the §7.3 Analytics OAuth flow above: this is a public,
 * API-key-only lookup (no consent screen, no token storage), so it's viable
 * today rather than blocked on OAuth review.
 *
 * subscriber_count/channel_view_count/media_count are withheld from
 * `authenticated`'s column grant (same as verified_top_countries), so this
 * always writes through the service-role client — never through the
 * caller's own, regardless of who is calling. engagement_rate has no such
 * grant restriction (a creator can already set it manually), but is written
 * the same way here for one consistent code path; overwriting the
 * creator's own manually-entered value is the point of this sync, not an
 * accident — the button is explicitly "Sync from YouTube", not "Add to".
 */
export async function syncYoutubeStats(
  _prev: SyncYoutubeState,
  formData: FormData,
): Promise<SyncYoutubeState> {
  const profile = await requireProfile();
  // Creator-only on the server, not just hidden in the nav (lib/access.ts).
  if (!canUseCreatorFeatures(profile.role)) return { error: CREATOR_ONLY_ERROR, synced: false };

  const mediaKitId = String(formData.get("media_kit_id") ?? "");
  if (!mediaKitId) return { error: "Missing media kit.", synced: false };

  // Caller's own client: RLS already scopes this to a kit the caller may
  // read, and the ownership + platform check below is the real gate before
  // any API call or write happens.
  const supabase = await createClient();
  const { data: kit } = await supabase
    .from("media_kits")
    .select("id, creator_id, platform, platform_handle")
    .eq("id", mediaKitId)
    .single();

  if (!kit || kit.creator_id !== profile.id || kit.platform !== "youtube") {
    return { error: "That media kit could not be found.", synced: false };
  }

  // Every sync spends the project's shared YouTube Data API quota, so one
  // account must not be able to exhaust it for everyone.
  const limit = await consumeRateLimit("platform_sync", profile.id);
  if (!limit.allowed) return { error: limit.message, synced: false };
  const ref = await youtubeChannelRef(profile.id, kit.platform_handle);
  if (!ref) {
    return { error: "actionErrors.youtubeConnectOrHandle", synced: false };
  }

  const stats = await fetchYoutubeChannelStats(ref);
  if (!stats) {
    return {
      error:
        "actionErrors.youtubeNotReached",
      synced: false,
    };
  }

  const result = await persistYoutubeStats(kit.id, profile.id, stats);
  if (!result.ok) {
    return { error: "actionErrors.youtubeStatsNotSaved", synced: false };
  }

  revalidatePath("/media-kit");
  revalidatePath("/analyzer");
  return { error: null, synced: true };
}

export type SyncInstagramState = {
  error: string | null;
  synced: boolean;
};

/**
 * "Sync from Instagram" — follower/media counts via the Business Account's
 * own fields, through the already-established §7.3 OAuth connection (there
 * is no API-key-only public path for Instagram the way there is for
 * YouTube's Data API, so this needs the same token syncVerifiedGeo uses).
 */
export async function syncInstagramStats(
  _prev: SyncInstagramState,
  _formData: FormData,
): Promise<SyncInstagramState> {
  const profile = await requireProfile();
  // Creator-only on the server, not just hidden in the nav (lib/access.ts).
  if (!canUseCreatorFeatures(profile.role)) return { error: CREATOR_ONLY_ERROR, synced: false };

  const limit = await consumeRateLimit("platform_sync", profile.id);
  if (!limit.allowed) return { error: limit.message, synced: false };

  const result = await syncInstagramKit(profile.id);
  if (result !== "synced") {
    const error = {
      expired: "Your connection has expired or is missing — reconnect above.",
      no_account: "Reconnect above to sync.",
      no_response: "actionErrors.instagramNoResponse",
      not_saved: "actionErrors.instagramStatsNotSaved",
    }[result];
    return { error, synced: false };
  }

  revalidatePath("/media-kit");
  return { error: null, synced: true };
}

export type DetectNicheState = {
  error: string | null;
  result: { category: string; tags: string[] } | null;
};

/**
 * "Detect niche" — AI classification of a creator's own recent video/post
 * titles, descriptions and captions (§9 extension; see the §12 scope note
 * in src/lib/ai/niche.ts for why this is a different use than deal
 * evaluation). Overwrites content_category directly and adds content_tags —
 * see the migration 0016 comment for why neither is a new "verified" field.
 *
 * YouTube: public API-key lookup, needs only platform_handle. Instagram:
 * needs the §7.3 OAuth connection, since captions aren't public data.
 */
export async function detectNiche(
  _prev: DetectNicheState,
  formData: FormData,
): Promise<DetectNicheState> {
  const profile = await requireProfile();
  // Creator-only on the server, not just hidden in the nav (lib/access.ts).
  if (!canUseCreatorFeatures(profile.role)) return { error: CREATOR_ONLY_ERROR, result: null };

  const mediaKitId = String(formData.get("media_kit_id") ?? "");
  if (!mediaKitId) return { error: "Missing media kit.", result: null };

  const supabase = await createClient();
  const { data: kit } = await supabase
    .from("media_kits")
    .select("id, creator_id, platform, platform_handle")
    .eq("id", mediaKitId)
    .single();

  if (!kit || kit.creator_id !== profile.id) {
    return { error: "That media kit could not be found.", result: null };
  }

  // Gated before the platform fetch, not just before the AI call: this action
  // also spends YouTube Data API or Instagram Graph quota on the way.
  const limit = await consumeRateLimit("ai_detect_niche", profile.id);
  if (!limit.allowed) return { error: limit.message, result: null };

  let items: string[] = [];
  if (kit.platform === "youtube") {
    const ref = await youtubeChannelRef(profile.id, kit.platform_handle);
    if (!ref) {
      return { error: "actionErrors.youtubeConnectOrHandle", result: null };
    }
    const videos = await fetchYoutubeRecentVideos(ref);
    if (!videos) {
      return {
        error: "actionErrors.youtubeVideosUnreadable",
        result: null,
      };
    }
    items = videos.map((v) => `${v.title}\n${v.description}`);
  } else if (kit.platform === "instagram") {
    const accessToken = await instagramOAuth.getValidAccessToken(profile.id);
    if (!accessToken) {
      return { error: "Reconnect Instagram above to detect your niche.", result: null };
    }
    const service = createAdminClient();
    const { data: connection } = await service
      .from("oauth_connections")
      .select("external_account_id")
      .eq("creator_id", profile.id)
      .eq("platform", "instagram")
      .maybeSingle();
    if (!connection?.external_account_id) {
      return { error: "Reconnect Instagram above to detect your niche.", result: null };
    }
    const posts = await instagramOAuth.fetchRecentCaptions(
      accessToken,
      connection.external_account_id,
    );
    if (!posts) {
      return {
        error: "actionErrors.instagramPostsUnreadable",
        result: null,
      };
    }
    items = posts.map((p) => p.caption);
  } else {
    return {
      error: "Niche detection is only available for YouTube and Instagram right now.",
      result: null,
    };
  }

  const niche = await detectNicheWithAi(items);
  if (!niche) {
    return {
      error: "actionErrors.nicheUnavailable",
      result: null,
    };
  }

  const service = createAdminClient();
  const { error } = await service
    .from("media_kits")
    .update({ content_category: niche.category, content_tags: niche.tags })
    .eq("id", mediaKitId);

  if (error) {
    return {
      error: "actionErrors.nicheNotSaved",
      result: null,
    };
  }

  revalidatePath("/media-kit");
  revalidatePath("/analyzer");
  return { error: null, result: niche };
}

export type AudienceCommentsState = {
  error: string | null;
  result: (AudienceSummary & { commentCount: number }) | null;
};

/**
 * "What your audience says": reads the comments under the creator's latest
 * Instagram posts (instagram_manage_comments) and returns an AI summary of
 * what they praise and ask for. At the creator's request only; the comment
 * texts go to the AI once and are not stored, and nothing is saved.
 */
export async function summarizeInstagramAudience(
  _prev: AudienceCommentsState,
  formData: FormData,
): Promise<AudienceCommentsState> {
  const profile = await requireProfile();
  if (!canUseCreatorFeatures(profile.role)) return { error: CREATOR_ONLY_ERROR, result: null };

  const language = formData.get("language") === "ar" ? "ar" : "en";

  // Before the Instagram reads, not just the AI call: both cost.
  const limit = await consumeRateLimit("ai_audience_comments", profile.id);
  if (!limit.allowed) return { error: limit.message, result: null };

  const accessToken = await instagramOAuth.getValidAccessToken(profile.id);
  if (!accessToken) return { error: "audienceComments.reconnect", result: null };
  const service = createAdminClient();
  const { data: connection } = await service
    .from("oauth_connections")
    .select("external_account_id")
    .eq("creator_id", profile.id)
    .eq("platform", "instagram")
    .maybeSingle();
  if (!connection?.external_account_id) return { error: "audienceComments.reconnect", result: null };

  const comments = await instagramOAuth.fetchRecentComments(accessToken, connection.external_account_id);
  if (!comments) return { error: "audienceComments.unreadable", result: null };
  if (comments.length < MIN_COMMENTS_FOR_SUMMARY) return { error: "audienceComments.tooFew", result: null };

  const summary = await summarizeAudienceComments(comments, language);
  if (!summary) return { error: "audienceComments.unavailable", result: null };
  return { error: null, result: { ...summary, commentCount: comments.length } };
}

export type CreatorProfileState = { error: string | null; saved: boolean };

const SOCIAL_KEYS = ["youtube", "instagram", "tiktok", "x", "twitch"] as const;
const MAX_ATTEMPTS = 5;

/**
 * Generates a short, URL-safe slug from a display name, appending a random
 * suffix on collision. Runs against the admin client because checking
 * another profile's shareable_slug for uniqueness needs a read RLS would
 * never grant a creator's own client (profiles_select is own-row-only) —
 * see 0003_rls_policies.sql.
 */
async function generateUniqueSlug(
  admin: SupabaseClient<Database>,
  fullName: string,
): Promise<string> {
  const base = toHandle(fullName);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const candidate = attempt === 0 ? base : `${base}${Math.floor(1000 + Math.random() * 9000)}`;
    const { data } = await admin
      .from("profiles")
      .select("id")
      .eq("shareable_slug", candidate)
      .maybeSingle();
    if (!data) return candidate;
  }
  return `${base}${Date.now().toString(36)}`;
}

/**
 * Saves the Media Kit's "Creator Profile" layer (migration 0017) — bio,
 * avatar, country, language, base rate, social handles, and generates the
 * shareable slug on first save. Additive to §7's verified-audience model,
 * not a replacement: nothing here touches avg_views, engagement_rate,
 * declared/verified_top_countries or audience_verified.
 *
 * Runs against the admin client rather than the caller's own: the slug
 * uniqueness check needs a cross-profile read RLS does not grant (see
 * generateUniqueSlug above), and every column written here is already
 * scoped to `.eq("id", profile.id)` from requireProfile(), so there is no
 * path to touching a row that isn't the caller's own.
 */
export async function saveCreatorProfile(
  _prev: CreatorProfileState,
  formData: FormData,
): Promise<CreatorProfileState> {
  const profile = await requireProfile();
  // Creator-only on the server, not just hidden in the nav (lib/access.ts).
  if (!canUseCreatorFeatures(profile.role)) return { error: CREATOR_ONLY_ERROR, saved: false };

  // The bio goes on the public media kit: phone numbers and emails never do (§55).
  const bio = stripContact(String(formData.get("bio") ?? "").slice(0, 1000)) || null;
  const country = String(formData.get("country") ?? "").trim().slice(0, 100) || null;
  const primaryLanguage = String(formData.get("primary_language") ?? "").trim().slice(0, 100) || null;
  const baseRateRaw = String(formData.get("base_rate_usd") ?? "").trim();
  const baseRateUsd = baseRateRaw ? Number(baseRateRaw) : null;

  if (baseRateUsd !== null && (!Number.isFinite(baseRateUsd) || baseRateUsd < 0)) {
    return { error: "Base rate must be a non-negative, whole number.", saved: false };
  }

  const socialLinks: SocialLinks = {};
  for (const key of SOCIAL_KEYS) {
    const value = String(formData.get(`social_${key}`) ?? "").trim();
    const handle = normalizeSocial(key, value);
    if (handle) socialLinks[key] = handle.slice(0, 200);
  }

  // §6: the public profile is a path companies reach creators by, so it follows
  // the same no-direct-contact rule as chat. Free text and handles that carry a
  // phone, email or messaging link are refused rather than published; a social
  // value must be a plain handle.
  const publicText = [bio, country, primaryLanguage, ...Object.values(socialLinks)].filter((v): v is string => Boolean(v));
  if (publicText.some((v) => maskSensitiveData(v).isMasked) || Object.values(socialLinks).some((v) => !/^[\w.\-]{1,100}$/.test(v.replace(/^@/, "")))) {
    return { error: "Your profile can't include phone numbers, email addresses or messaging links. Use plain social handles only.", saved: false };
  }

  const admin = createAdminClient();

  const shareableSlug = profile.shareable_slug ?? (await generateUniqueSlug(admin, profile.full_name));

  const { error } = await admin
    .from("profiles")
    .update({
      bio,
      // avatar_url is no longer a typed link: it is set only by the upload
      // route (/api/uploads/avatar), which stores the file in the caller's
      // own folder and writes the URL itself.
      country,
      primary_language: primaryLanguage,
      base_rate_usd: baseRateUsd,
      social_links: Object.keys(socialLinks).length ? socialLinks : null,
      shareable_slug: shareableSlug,
    })
    .eq("id", profile.id);

  if (error) {
    return {
      error: "actionErrors.notSaved",
      saved: false,
    };
  }

  revalidatePath("/media-kit");
  revalidatePath("/dashboard");
  return { error: null, saved: true };
}
