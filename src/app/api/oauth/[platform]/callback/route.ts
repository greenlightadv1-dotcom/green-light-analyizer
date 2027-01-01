import { after, NextResponse, type NextRequest } from "next/server";
import { connectionHome, requireConnectingProfile } from "@/lib/auth";
import { canUseCreatorFeatures } from "@/lib/access";
import { verificationAvailability } from "@/lib/media-kit/platforms";
import { createAdminClient } from "@/lib/supabase/admin";
import { autoSyncYoutubeOnConnect, autoSyncYoutubeGeoOnConnect } from "@/lib/media-kit/youtube-sync";
import { autoBuildChannelProfileOnConnect } from "@/lib/media-kit/channel-profile-sync";
import {
  isOAuthPlaceholderPlatform,
  isRealOAuthPlatform,
} from "@/lib/oauth/platforms";
import { verifyOAuthState } from "@/lib/oauth/state";
import { saveOAuthTokens } from "@/lib/oauth/tokens";
import * as youtube from "@/lib/oauth/youtube";
import * as instagram from "@/lib/oauth/instagram";
import { syncInstagramKit } from "@/lib/media-kit/instagram-sync";
import { missingYouTubeScopes } from "@/lib/oauth/youtube-scopes";
import { hasBasicPermission } from "@/lib/oauth/instagram-login";
import { log } from "@/lib/log";

/**
 * OAuth callback — completes what start/route.ts began.
 *
 * Every failure path redirects back to /media-kit with an error query param
 * rather than a raw error page: the creator is mid-flow from an external
 * site, and a dead end here reads as "the whole feature is broken" even when
 * only one step is (an unregistered app, an expired code, a stale state).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ platform: string }> },
) {
  const { platform } = await params;

  if (!isRealOAuthPlatform(platform)) {
    if (!isOAuthPlaceholderPlatform(platform)) {
      return NextResponse.json({ error: "Unknown platform." }, { status: 404 });
    }
    return NextResponse.json(
      { error: `${platform} is not configured on this environment yet.` },
      { status: 501 },
    );
  }

  const profile = await requireConnectingProfile();
  const failureUrl = new URL(connectionHome(profile), request.url);

  // Defence in depth behind the start route's own check: a non-creator never
  // gets a token exchanged or stored, even with a valid signed state.
  if (!canUseCreatorFeatures(profile.role)) {
    failureUrl.searchParams.set("oauth_error", platform);
    return NextResponse.redirect(failureUrl);
  }

  // The platform's integration must be operational here too, not only at the
  // start route (W2). The signed state names the creator, not the platform,
  // so a state issued for YouTube would otherwise complete an Instagram
  // callback while Instagram is still in development. Checked before the
  // state and before any token exchange, so nothing is sent to the provider.
  if (verificationAvailability(platform) !== "available") {
    failureUrl.searchParams.set("oauth_error", platform);
    return NextResponse.redirect(failureUrl);
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const providerError = request.nextUrl.searchParams.get("error");

  if (providerError || !code || !state || !verifyOAuthState(state, profile.id)) {
    // Which of the four failed, never the values themselves.
    log.warn("oauth_callback.rejected", {
      platform,
      provider_error: providerError ? providerError.slice(0, 60) : null,
      has_code: Boolean(code),
      has_state: Boolean(state),
    });
    failureUrl.searchParams.set("oauth_error", platform);
    return NextResponse.redirect(failureUrl);
  }

  const tokens =
    platform === "youtube"
      ? await youtube.exchangeCodeForTokens(code)
      : await instagram.exchangeCodeForTokens(code);

  if (!tokens) {
    failureUrl.searchParams.set("oauth_error", platform);
    return NextResponse.redirect(failureUrl);
  }

  // Instagram lists what was granted with the token. Without the basic
  // permission nothing can be read, so nothing is stored.
  if (platform === "instagram") {
    const granted = (tokens as { permissions?: string[] }).permissions ?? [];
    if (!hasBasicPermission(granted)) {
      log.warn("instagram_oauth.basic_permission_missing", { granted: granted.join(",") });
      failureUrl.searchParams.set("oauth_error", platform);
      return NextResponse.redirect(failureUrl);
    }
  }

  // Google's consent is granular: a creator can untick a scope and still land
  // here. Check what was actually granted before anything is stored, so a
  // token that cannot sync is never saved and the kit never marked connected
  // (youtube-scopes.ts).
  if (platform === "youtube") {
    const missing = missingYouTubeScopes((tokens as { scope?: unknown }).scope);
    if (missing.length > 0) {
      log.warn("youtube_oauth.scopes_missing", { missing });
      failureUrl.searchParams.set("oauth_error", platform);
      return NextResponse.redirect(failureUrl);
    }
  }

  const externalAccountId =
    platform === "youtube"
      ? await youtube.resolveChannelId(tokens.access_token)
      : await instagram.resolveInstagramAccountId(
          tokens.access_token,
          (tokens as { user_id?: string | null }).user_id ?? null,
        );

  if (!externalAccountId) {
    log.warn("oauth_callback.no_account", { platform });
    failureUrl.searchParams.set("oauth_error", platform);
    return NextResponse.redirect(failureUrl);
  }

  // Google tokens are short-lived with a refresh_token; Instagram's are
  // long-lived with no refresh_token (refreshed in place instead, see
  // instagram.ts's getValidAccessToken). Falling back to a generous 60-day window covers that case
  // without the callback needing to know the difference. Known by `platform`
  // rather than a structural `in` check on the union, which TS can't narrow
  // cleanly here since the two token shapes only differ by optional fields.
  const isGoogleToken = platform === "youtube";
  // Both providers now return expires_in: Google's short-lived token, and the
  // long-lived Meta token instagram.ts exchanges for (about 60 days). The
  // 60-day fallback only covers a Meta response that omits it.
  const expiresInSeconds =
    typeof tokens.expires_in === "number" && tokens.expires_in > 0
      ? tokens.expires_in
      : 60 * 24 * 60 * 60;

  await saveOAuthTokens(profile.id, platform, {
    accessToken: tokens.access_token,
    refreshToken: isGoogleToken
      ? ((tokens as { refresh_token?: string }).refresh_token ?? null)
      : null,
    expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    externalAccountId,
    scope: isGoogleToken
      ? ((tokens as { scope?: string }).scope ?? null)
      : ((tokens as { permissions?: string[] }).permissions ?? []).join(",") || null,
  });

  const service = createAdminClient();
  await service.from("media_kits").upsert(
    {
      creator_id: profile.id,
      platform,
      analytics_oauth_connected: true,
      last_synced_at: new Date().toISOString(),
    },
    { onConflict: "creator_id,platform" },
  );

  // Connect once, data pulled: the moment YouTube is connected, use the
  // channel id we just resolved to pull stats and verified geography, so the
  // Media Kit already shows data and never asks for a handle. Best-effort —
  // a slow or failed sync here never blocks the redirect (the creator can
  // still press "Sync now").
  // Instagram is pulled here too (followers, posts, recent views).
  if (platform === "instagram") {
    await Promise.allSettled([syncInstagramKit(profile.id)]);
  }
  if (platform === "youtube") {
    await Promise.allSettled([
      autoSyncYoutubeOnConnect(profile.id, externalAccountId),
      autoSyncYoutubeGeoOnConnect(profile.id, externalAccountId),
    ]);
    // The channel profile that grounds the daily content idea (0046): one more
    // YouTube read and one model call, so it runs after the redirect is sent
    // rather than holding it. Best-effort; the daily run builds it if this fails.
    try {
      after(() => autoBuildChannelProfileOnConnect(profile.id, externalAccountId));
    } catch {
      // Outside a request scope (tests, scripts): skipped, the daily run builds it.
    }
  }

  const successUrl = new URL(connectionHome(profile), request.url);
  successUrl.searchParams.set("oauth_connected", platform);
  return NextResponse.redirect(successUrl);
}
