import "server-only";

import { getOAuthConnection, saveOAuthTokens } from "./tokens";
import { parseFollowerCountries } from "./instagram-demographics";
import { parseMediaViews } from "./instagram-views";
import {
  IG_LONG_LIVED_URL,
  IG_REFRESH_URL,
  IG_TOKEN_URL,
  buildInstagramAuthorizeUrl,
  instagramErrorReason,
  parseLongTokenResponse,
  parseMeResponse,
  parseShortTokenResponse,
  shouldRefresh,
  type InstagramProfile,
  type InstagramShortToken,
} from "./instagram-login";
import { log } from "@/lib/log";
import type { CountryShare } from "@/lib/types/database";

/**
 * Instagram connection (§7.3) through the Instagram API with Instagram Login
 * (Business Login for Instagram): the creator signs in on instagram.com with
 * their own username and password. No Facebook account or Facebook Page is
 * needed, only a professional (Creator or Business) account. Personal
 * accounts have no API at all since Meta closed the Basic Display API.
 *
 * Until 2027-01-01 this went through Facebook Login and found the Instagram
 * account via a Facebook Page, so every creator without a linked Page failed
 * at the callback with no reason shown.
 *
 * Needs INSTAGRAM_APP_ID / INSTAGRAM_APP_SECRET: the Instagram app id and
 * secret from the Meta App Dashboard (Instagram > API setup with Instagram
 * login > Business login settings). They are not the Meta app's own id and
 * secret. Advanced Access (App Review) is needed before accounts that are not
 * added as Instagram testers on the app can connect.
 */

/**
 * One Graph API version for every call. Meta keeps a version for about two
 * years; move it before that runs out.
 */
export const GRAPH_VERSION = "v26.0";
const GRAPH = `https://graph.instagram.com/${GRAPH_VERSION}`;

function redirectUri(): string {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (!base) throw new Error("NEXT_PUBLIC_APP_URL is not set.");
  return `${base}/api/oauth/instagram/callback`;
}

/** null when INSTAGRAM_APP_ID or NEXT_PUBLIC_APP_URL is unset. */
export function buildAuthorizationUrl(state: string): string | null {
  const appId = process.env.INSTAGRAM_APP_ID;
  if (!appId || !process.env.NEXT_PUBLIC_APP_URL) return null;
  return buildInstagramAuthorizeUrl({ appId, redirectUri: redirectUri(), state });
}

type TokenResult = {
  access_token: string;
  expires_in?: number;
  /** The Instagram professional account id from the code exchange. */
  user_id: string | null;
  permissions: string[];
};

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Code → short-lived token (about an hour) → long-lived token (about 60 days,
 * with its real expires_in). Every failed step is logged with Instagram's own
 * error type and message (never a token), so a failed connection can be
 * traced in the Vercel logs.
 */
export async function exchangeCodeForTokens(code: string): Promise<TokenResult | null> {
  const appId = process.env.INSTAGRAM_APP_ID;
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  if (!appId || !appSecret) {
    log.warn("instagram_oauth.not_configured", {});
    return null;
  }

  let short: InstagramShortToken | null = null;
  try {
    const response = await fetch(IG_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        grant_type: "authorization_code",
        redirect_uri: redirectUri(),
        // Instagram appends "#_" to the redirect; it is not part of the code.
        code: code.replace(/#_$/, ""),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = await readJson(response);
    short = response.ok ? parseShortTokenResponse(body) : null;
    if (!short) {
      log.warn("instagram_oauth.code_exchange_failed", { status: response.status, reason: instagramErrorReason(body) });
      return null;
    }
  } catch (error) {
    log.warn("instagram_oauth.code_exchange_failed", { error });
    return null;
  }
  if (!short) return null;

  let expiresIn: number | undefined;
  let accessToken = short.accessToken;
  try {
    const params = new URLSearchParams({
      grant_type: "ig_exchange_token",
      client_secret: appSecret,
      access_token: short.accessToken,
    });
    const response = await fetch(`${IG_LONG_LIVED_URL}?${params.toString()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    const body = await readJson(response);
    const long = response.ok ? parseLongTokenResponse(body) : null;
    if (long) {
      accessToken = long.accessToken;
      expiresIn = long.expiresIn ?? undefined;
    } else {
      // The short-lived token still works for the first sync; the creator
      // reconnects when it runs out.
      log.warn("instagram_oauth.long_lived_failed", { status: response.status, reason: instagramErrorReason(body) });
      expiresIn = 3600;
    }
  } catch (error) {
    log.warn("instagram_oauth.long_lived_failed", { error });
    expiresIn = 3600;
  }

  return { access_token: accessToken, expires_in: expiresIn, user_id: short.userId, permissions: short.permissions };
}

/** The professional account behind this token: GET /me. */
export async function fetchProfile(accessToken: string): Promise<InstagramProfile | null> {
  try {
    const params = new URLSearchParams({ fields: "user_id,username,account_type", access_token: accessToken });
    const response = await fetch(`${GRAPH}/me?${params.toString()}`, { signal: AbortSignal.timeout(10_000) });
    const body = await readJson(response);
    const profile = response.ok ? parseMeResponse(body) : null;
    if (!profile) log.warn("instagram_oauth.profile_failed", { status: response.status, reason: instagramErrorReason(body) });
    return profile;
  } catch (error) {
    log.warn("instagram_oauth.profile_failed", { error });
    return null;
  }
}

/**
 * The Instagram professional account id for this token: /me's user_id, or the
 * id the code exchange returned when /me cannot be read.
 */
export async function resolveInstagramAccountId(
  accessToken: string,
  fromExchange: string | null,
): Promise<string | null> {
  const profile = await fetchProfile(accessToken);
  return profile?.userId ?? fromExchange;
}

/**
 * A currently-valid access token for this creator's Instagram connection.
 * A long-lived token with under 10 days left is refreshed for another 60
 * days (Instagram allows this for a valid token at least a day old). An
 * expired one asks the creator to reconnect.
 */
export async function getValidAccessToken(creatorId: string): Promise<string | null> {
  const connection = await getOAuthConnection(creatorId, "instagram");
  if (!connection) return null;
  const now = new Date();
  const expiresAt = new Date(connection.expires_at);
  if (expiresAt <= now) return null;

  const updatedAt = connection.updated_at ? new Date(connection.updated_at) : null;
  if (!shouldRefresh({ expiresAt, updatedAt, now })) return connection.access_token;

  try {
    const params = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: connection.access_token });
    const response = await fetch(`${IG_REFRESH_URL}?${params.toString()}`, { signal: AbortSignal.timeout(10_000) });
    const body = await readJson(response);
    const fresh = response.ok ? parseLongTokenResponse(body) : null;
    if (!fresh) {
      log.warn("instagram_oauth.refresh_failed", { status: response.status, reason: instagramErrorReason(body) });
      return connection.access_token;
    }
    await saveOAuthTokens(creatorId, "instagram", {
      accessToken: fresh.accessToken,
      refreshToken: null,
      expiresAt: new Date(now.getTime() + (fresh.expiresIn ?? 60 * 24 * 60 * 60) * 1000).toISOString(),
      externalAccountId: connection.external_account_id,
      scope: connection.scope,
    });
    return fresh.accessToken;
  } catch (error) {
    log.warn("instagram_oauth.refresh_failed", { error });
    return connection.access_token;
  }
}

export type InstagramBasicMetrics = {
  followersCount: number | null;
  mediaCount: number | null;
};

/** Follower/media counts via the Instagram Business Account's own fields. */
export async function fetchBasicMetrics(
  accessToken: string,
  igUserId: string,
): Promise<InstagramBasicMetrics | null> {
  try {
    const response = await fetch(
      `${GRAPH}/${igUserId}?fields=followers_count,media_count&access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!response.ok) return null;

    const body: { followers_count?: number; media_count?: number } =
      await response.json();

    return {
      followersCount: body.followers_count ?? null,
      mediaCount: body.media_count ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * View counts of the latest 20 posts (`views` insight, one call per post). A
 * post without it (an album, or one older than the professional account) is
 * left out. Null when the post list itself cannot be read.
 */
export async function fetchRecentViews(
  accessToken: string,
  igUserId: string,
): Promise<number[] | null> {
  const get = async (path: string, params: Record<string, string>): Promise<unknown> => {
    try {
      const query = new URLSearchParams({ ...params, access_token: accessToken });
      const response = await fetch(`${GRAPH}/${path}?${query.toString()}`, {
        signal: AbortSignal.timeout(10_000),
      });
      return response.ok ? await response.json() : null;
    } catch {
      return null;
    }
  };

  const list = (await get(`${igUserId}/media`, { fields: "id", limit: "20" })) as
    | { data?: { id?: string }[] }
    | null;
  if (!list) return null;
  const ids = (list.data ?? []).map((m) => m.id).filter((id): id is string => Boolean(id));
  const views = await Promise.all(
    ids.map(async (id) => parseMediaViews(await get(`${encodeURIComponent(id)}/insights`, { metric: "views" }))),
  );
  return views.filter((v): v is number => v !== null);
}

export type InstagramRecentPost = {
  caption: string;
};

/**
 * Captions of the most recent posts, for AI niche detection
 * (src/lib/ai/niche.ts). Instagram has no separate "title" field the way a
 * YouTube video does — the caption is the only text a post carries.
 */
export async function fetchRecentCaptions(
  accessToken: string,
  igUserId: string,
): Promise<InstagramRecentPost[] | null> {
  try {
    const response = await fetch(
      `${GRAPH}/${igUserId}/media?fields=caption&limit=10&access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!response.ok) return null;

    const body: { data?: { caption?: string }[] } = await response.json();
    const captions = (body.data ?? [])
      .map((post) => post.caption)
      .filter((caption): caption is string => Boolean(caption?.trim()));

    return captions.length > 0 ? captions.map((caption) => ({ caption })) : null;
  } catch {
    return null;
  }
}

/**
 * Audience country breakdown via `follower_demographics` (the old
 * `audience_country` metric is retired). Parsed by instagram-demographics.ts.
 */
export async function fetchAudienceCountries(
  accessToken: string,
  igUserId: string,
): Promise<CountryShare[] | null> {
  try {
    const params = new URLSearchParams({
      metric: "follower_demographics",
      period: "lifetime",
      metric_type: "total_value",
      breakdown: "country",
      timeframe: "last_90_days",
      access_token: accessToken,
    });
    const response = await fetch(`${GRAPH}/${igUserId}/insights?${params.toString()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    return parseFollowerCountries(await response.json());
  } catch {
    return null;
  }
}
