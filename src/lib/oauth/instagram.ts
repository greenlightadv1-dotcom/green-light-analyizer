import "server-only";

import { getOAuthConnection } from "./tokens";
import { parseFollowerCountries } from "./instagram-demographics";
import { parseMediaViews } from "./instagram-views";
import {
  buildUnifiedLoginUrl,
  expiresInSeconds,
  graphErrorReason,
  parseAssignedAccounts,
  parseUnifiedTokenResponse,
} from "./instagram-unified";
import { COMMENTS_PER_POST, commentTexts, postsWithComments } from "./instagram-comments";
import { log } from "@/lib/log";
import type { CountryShare } from "@/lib/types/database";

/**
 * Instagram connection (§7.3) through Meta's Instagram API with Unified
 * Login: the creator signs in with their Instagram account itself (or
 * Facebook) in Meta's dialog. No Facebook Page is needed, only a
 * professional (Creator or Business) account. Personal accounts have no API.
 *
 * Until 2027-01-01 this used plain Facebook Login and found the Instagram
 * account through a Facebook Page, so every creator without a linked Page
 * failed at the callback with no reason shown. Instagram Login (the
 * instagram.com flow) is closed to newer Meta apps, Green Light's included,
 * which is why Unified Login is used.
 *
 * Needs META_APP_ID / META_APP_SECRET (the Meta app's own) and
 * INSTAGRAM_CONFIG_ID: the id of the configuration made in App Dashboard >
 * Instagram API > API setup with Unified login > Create new configuration,
 * with instagram_basic, instagram_manage_insights and
 * instagram_manage_comments. Before App Review
 * (Advanced Access), only people with a role on the app or invited as
 * Instagram testers can connect.
 */

/**
 * One Graph API version for every call. Meta keeps a version for about two
 * years; move it before that runs out.
 */
export const GRAPH_VERSION = "v26.0";
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
const TOKEN_URL = `${GRAPH}/oauth/access_token`;

function redirectUri(): string {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (!base) throw new Error("NEXT_PUBLIC_APP_URL is not set.");
  return `${base}/api/oauth/instagram/callback`;
}

/** null when META_APP_ID, INSTAGRAM_CONFIG_ID or NEXT_PUBLIC_APP_URL is unset. */
export function buildAuthorizationUrl(state: string): string | null {
  const appId = process.env.META_APP_ID;
  const configId = process.env.INSTAGRAM_CONFIG_ID;
  if (!appId || !configId || !process.env.NEXT_PUBLIC_APP_URL) return null;
  return buildUnifiedLoginUrl({ appId, configId, redirectUri: redirectUri(), state });
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Code → Business Integration System User access token. Its lifetime is set
 * by the configuration ("Never" gives no expires_in). A failure is logged
 * with Meta's own error type and message, never a token or code.
 */
export async function exchangeCodeForTokens(
  code: string,
): Promise<{ access_token: string; expires_in: number } | null> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (!appId || !appSecret) {
    log.warn("instagram_oauth.not_configured", {});
    return null;
  }
  try {
    const params = new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirectUri(),
      code,
    });
    const response = await fetch(`${TOKEN_URL}?${params.toString()}`, { signal: AbortSignal.timeout(10_000) });
    const body = await readJson(response);
    const token = response.ok ? parseUnifiedTokenResponse(body) : null;
    if (!token) {
      log.warn("instagram_oauth.code_exchange_failed", { status: response.status, reason: graphErrorReason(body) });
      return null;
    }
    return { access_token: token.accessToken, expires_in: expiresInSeconds(token) };
  } catch (error) {
    log.warn("instagram_oauth.code_exchange_failed", { error });
    return null;
  }
}

/**
 * The Instagram professional account the creator shared: the first of
 * /me/assigned_instagram_accounts (with this token, /me is the system user,
 * not the creator). Several shared accounts are logged; the first is used.
 */
export async function resolveInstagramAccountId(accessToken: string): Promise<string | null> {
  try {
    const params = new URLSearchParams({ fields: "id,username", limit: "25", access_token: accessToken });
    const response = await fetch(`${GRAPH}/me/assigned_instagram_accounts?${params.toString()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    const body = await readJson(response);
    if (!response.ok) {
      log.warn("instagram_oauth.accounts_failed", { status: response.status, reason: graphErrorReason(body) });
      return null;
    }
    const accounts = parseAssignedAccounts(body);
    if (accounts.length === 0) log.warn("instagram_oauth.no_shared_account", {});
    if (accounts.length > 1) log.info("instagram_oauth.several_accounts", { count: accounts.length });
    return accounts[0]?.id ?? null;
  } catch (error) {
    log.warn("instagram_oauth.accounts_failed", { error });
    return null;
  }
}

/**
 * A currently-valid access token for this creator's Instagram connection.
 * A system-user token has no refresh; an expired or revoked one asks the
 * creator to reconnect.
 */
export async function getValidAccessToken(creatorId: string): Promise<string | null> {
  const connection = await getOAuthConnection(creatorId, "instagram");
  if (!connection) return null;
  return new Date(connection.expires_at) > new Date() ? connection.access_token : null;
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

/**
 * Comment texts under the creator's latest posts that have comments
 * (instagram_manage_comments): up to POSTS_TO_READ posts, COMMENTS_PER_POST
 * each. Null when the post list cannot be read; an empty list when nobody
 * has commented. Used once for a summary and never stored.
 */
export async function fetchRecentComments(accessToken: string, igUserId: string): Promise<string[] | null> {
  const get = async (path: string, params: Record<string, string>): Promise<{ ok: boolean; body: unknown }> => {
    try {
      const query = new URLSearchParams({ ...params, access_token: accessToken });
      const response = await fetch(`${GRAPH}/${path}?${query.toString()}`, { signal: AbortSignal.timeout(10_000) });
      const body = await readJson(response);
      if (!response.ok) log.warn("instagram.comments_request_failed", { status: response.status, reason: graphErrorReason(body) });
      return { ok: response.ok, body };
    } catch (error) {
      log.warn("instagram.comments_request_failed", { error });
      return { ok: false, body: null };
    }
  };

  const list = await get(`${encodeURIComponent(igUserId)}/media`, { fields: "id,comments_count", limit: "15" });
  if (!list.ok) return null;
  const postIds = postsWithComments(list.body);
  const perPost = await Promise.all(
    postIds.map(async (id) => {
      const page = await get(`${encodeURIComponent(id)}/comments`, { fields: "text", limit: String(COMMENTS_PER_POST) });
      return page.ok ? commentTexts(page.body) : [];
    }),
  );
  return perPost.flat();
}
