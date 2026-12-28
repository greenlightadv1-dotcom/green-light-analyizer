import "server-only";

import { purgeVideoCurves } from "@/lib/g-room/purge";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { deleteOAuthConnection, getOAuthConnection, saveOAuthTokens } from "./tokens";
import { clearedChannelProfile, clearedShortsViews, clearedVerifiedGeo, clearedViewsSpread, clearedYouTubeStats, isRevokedGrant } from "./youtube-freshness";
import {
  REPORTS_ENDPOINT,
  audienceGeoFromReport,
  buildCountryViewsQuery,
  type AudienceGeoResult,
} from "./youtube-geo";
import { buildYouTubeAuthorizationParams } from "./youtube-scopes";

/**
 * YouTube Analytics OAuth (§7.3) — `youtube.readonly` + `yt-analytics.readonly`
 * (youtube-scopes.ts says why both, and how the callback checks them), sensitive
 * scopes needing a verified Google OAuth consent screen (review, not a full
 * CASA audit). Nothing here has been verified against a live call: outbound
 * access to Google's API is blocked from the sandbox this was built in, and
 * the app itself isn't registered yet. Written from Google's published API
 * reference — confirm each shape against one real connection before relying
 * on it.
 */

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

function redirectUri(): string {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (!base) throw new Error("NEXT_PUBLIC_APP_URL is not set.");
  return `${base}/api/oauth/youtube/callback`;
}

/** null when GOOGLE_OAUTH_CLIENT_ID or NEXT_PUBLIC_APP_URL is unset. */
export function buildAuthorizationUrl(state: string): string | null {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  if (!clientId || !process.env.NEXT_PUBLIC_APP_URL) return null;

  const params = buildYouTubeAuthorizationParams({
    clientId,
    redirectUri: redirectUri(),
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

type GoogleTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
};

export async function exchangeCodeForTokens(
  code: string,
): Promise<GoogleTokenResponse | null> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  try {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri(),
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

type RefreshResult =
  | { ok: true; tokens: GoogleTokenResponse }
  | { ok: false; revoked: boolean };

async function refreshAccessToken(refreshToken: string): Promise<RefreshResult> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) return { ok: false, revoked: false };

  try {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      return { ok: false, revoked: isRevokedGrant(response.status, body) };
    }
    return { ok: true, tokens: await response.json() };
  } catch {
    return { ok: false, revoked: false };
  }
}

/**
 * Delete every piece of YouTube API data Green Light holds for a creator: the
 * stored token, the verified geography, the synced public statistics (and
 * engagement_rate, whose provenance is mixed and unrecorded, so it is cleared
 * rather than risk keeping a synced value), the stored recent uploads and the
 * growth snapshots. What the creator typed in themselves (handle,
 * declared countries, category) stays; avg_views goes, since once connected it
 * is the synced median of recent uploads.
 *
 * Used on an in-app disconnect and when Google reports the grant revoked, the
 * two moments the Privacy Policy (section 5) and Google's verification review
 * of 2026-11-26 require it. Every step runs even if an earlier one fails, and
 * each failure is logged; the daily freshness job is the backstop.
 */
export async function purgeYouTubeData(creatorId: string): Promise<void> {
  const service = createAdminClient();
  const { error } = await service
    .from("media_kits")
    .update({
      ...clearedVerifiedGeo({ disconnect: true }),
      ...clearedYouTubeStats(),
      engagement_rate: null,
      // Derived from the synced uploads once connected (youtube-sync.ts), so it
      // is API data too and goes with the rest.
      avg_views: null,
      recent_videos_complete: null,
    })
    .eq("creator_id", creatorId)
    .eq("platform", "youtube");
  if (error) log.error("youtube_data.purge_kit_failed", { creator_id: creatorId, error });

  // The channel profile and its ideas (0046): their own update, so a database
  // without that migration cannot make the purge above fail.
  const { error: profileError } = await service
    .from("media_kits")
    .update(clearedChannelProfile())
    .eq("creator_id", creatorId)
    .eq("platform", "youtube");
  if (profileError && profileError.code !== "42703" && profileError.code !== "PGRST204") {
    log.error("youtube_data.purge_profile_failed", { creator_id: creatorId, error: profileError });
  }

  // The Shorts reach (0058), its own update for the same reason.
  const { error: shortsError } = await service
    .from("media_kits")
    .update(clearedShortsViews())
    .eq("creator_id", creatorId)
    .eq("platform", "youtube");
  if (shortsError && shortsError.code !== "42703" && shortsError.code !== "PGRST204") {
    log.error("youtube_data.purge_shorts_failed", { creator_id: creatorId, error: shortsError });
  }

  // The forecast's view ranges (0060), likewise.
  const { error: spreadError } = await service
    .from("media_kits")
    .update(clearedViewsSpread())
    .eq("creator_id", creatorId)
    .eq("platform", "youtube");
  if (spreadError && spreadError.code !== "42703" && spreadError.code !== "PGRST204") {
    log.error("youtube_data.purge_spread_failed", { creator_id: creatorId, error: spreadError });
  }

  for (const table of ["media_kit_videos", "media_kit_snapshots"] as const) {
    const { error: deleteError } = await service
      .from(table)
      .delete()
      .eq("creator_id", creatorId)
      .eq("platform", "youtube");
    if (deleteError) log.error("youtube_data.purge_rows_failed", { creator_id: creatorId, table, error: deleteError });
  }

  // The G room's per-video curves (0067): YouTube Analytics data too.
  await purgeVideoCurves(creatorId, "youtube");

  await deleteOAuthConnection(creatorId, "youtube");
}

/** Google refuses the grant (revoked or expired for good): purge it all. */
export async function clearRevokedYouTubeConnection(creatorId: string): Promise<void> {
  await purgeYouTubeData(creatorId);
  log.info("youtube_oauth.revoked_grant_cleared", { creator_id: creatorId });
}

export async function resolveChannelId(accessToken: string): Promise<string | null> {
  try {
    const response = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=id&mine=true",
      {
        headers: { authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) return null;
    const body: { items?: { id?: string }[] } = await response.json();
    return body.items?.[0]?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * A currently-valid access token for this creator's YouTube connection,
 * refreshing it first if expired. Checked on demand, not a cron job — same
 * pattern as the subscription-expiry check in requireProfile().
 */
export async function getValidAccessToken(creatorId: string): Promise<string | null> {
  const connection = await getOAuthConnection(creatorId, "youtube");
  if (!connection) return null;

  if (new Date(connection.expires_at) > new Date()) {
    return connection.access_token;
  }
  if (!connection.refresh_token) return null;

  const result = await refreshAccessToken(connection.refresh_token);
  if (!result.ok) {
    if (result.revoked) await clearRevokedYouTubeConnection(creatorId);
    return null;
  }
  const refreshed = result.tokens;

  await saveOAuthTokens(creatorId, "youtube", {
    accessToken: refreshed.access_token,
    // Google does not always re-issue a refresh_token on refresh; keep the
    // existing one when it doesn't.
    refreshToken: refreshed.refresh_token ?? connection.refresh_token,
    expiresAt: new Date(Date.now() + refreshed.expires_in * 1000).toISOString(),
    externalAccountId: connection.external_account_id,
    scope: refreshed.scope ?? connection.scope,
  });

  return refreshed.access_token;
}

/**
 * Verified audience geography: the share of the channel's views by country
 * over the last AUDIENCE_GEO_WINDOW_DAYS days (youtube-geo.ts explains the
 * query, the maths and why it is views rather than viewerPercentage).
 *
 * Returns an explicit result rather than null so the caller can tell "the
 * API failed" from "the channel has no country data yet" — and so neither can
 * be mistaken for an empty-but-valid answer.
 */
export async function fetchAudienceCountries(
  accessToken: string,
  channelId: string,
  now: Date = new Date(),
): Promise<AudienceGeoResult> {
  let response: Response;
  try {
    response = await fetch(
      `${REPORTS_ENDPOINT}?${buildCountryViewsQuery(channelId, now).toString()}`,
      {
        headers: { authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return { ok: false, reason: "network" };
  }

  if (!response.ok) return { ok: false, reason: "http_error", status: response.status };

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, reason: "malformed" };
  }
  return audienceGeoFromReport(body, now);
}
