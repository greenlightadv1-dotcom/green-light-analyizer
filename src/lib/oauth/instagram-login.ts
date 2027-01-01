/**
 * Instagram API with Instagram Login ("Business Login for Instagram").
 *
 * The creator signs in with their Instagram username and password on
 * instagram.com. No Facebook account or Facebook Page is needed; the account
 * only has to be a professional one (Creator or Business). This replaces the
 * old Facebook Login flow, which found the Instagram account through a
 * Facebook Page and failed for every creator whose account has no Page.
 *
 * Pure (no fetch, no env, no server-only) so it is unit-tested directly
 * (instagram-login.test.ts). The network half is instagram.ts.
 *
 * Source, read 2027-01-01: developers.facebook.com, Instagram Platform >
 * Instagram API with Instagram Login > Business Login for Instagram, and
 * Get started (GET /me fields) and Instagram Account Insights (the
 * follower_demographics metric is available with Instagram Login).
 */

export const IG_AUTHORIZE_URL = "https://www.instagram.com/oauth/authorize";
export const IG_TOKEN_URL = "https://api.instagram.com/oauth/access_token";
export const IG_LONG_LIVED_URL = "https://graph.instagram.com/access_token";
export const IG_REFRESH_URL = "https://graph.instagram.com/refresh_access_token";

/** Basics (profile, followers, media) and insights (views, audience countries). */
export const IG_SCOPES = ["instagram_business_basic", "instagram_business_manage_insights"] as const;

export function buildInstagramAuthorizeUrl(input: {
  appId: string;
  redirectUri: string;
  state: string;
}): string {
  const params = new URLSearchParams({
    client_id: input.appId,
    redirect_uri: input.redirectUri,
    response_type: "code",
    scope: IG_SCOPES.join(","),
    state: input.state,
  });
  return `${IG_AUTHORIZE_URL}?${params.toString()}`;
}

export type InstagramShortToken = {
  accessToken: string;
  /** The Instagram professional account id (IG_ID). */
  userId: string | null;
  /** Granted permissions, as Instagram listed them. */
  permissions: string[];
};

function str(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value;
  // Instagram ids are large numbers; a JSON number would lose digits, but
  // accept one rather than fail the connection.
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

/**
 * The code exchange answer. The docs show it wrapped in `data: [ … ]`; the
 * live API has also answered flat. Both are accepted.
 */
export function parseShortTokenResponse(body: unknown): InstagramShortToken | null {
  if (!body || typeof body !== "object") return null;
  const root = body as Record<string, unknown>;
  const inner = Array.isArray(root.data) ? root.data[0] : root;
  if (!inner || typeof inner !== "object") return null;
  const t = inner as Record<string, unknown>;
  const accessToken = str(t.access_token);
  if (!accessToken) return null;
  const raw = t.permissions;
  const permissions = Array.isArray(raw)
    ? raw.filter((p): p is string => typeof p === "string")
    : typeof raw === "string"
      ? raw.split(",").map((p) => p.trim()).filter(Boolean)
      : [];
  return { accessToken, userId: str(t.user_id), permissions };
}

export type InstagramLongToken = { accessToken: string; expiresIn: number | null };

/** The long-lived exchange and the refresh both answer { access_token, token_type, expires_in }. */
export function parseLongTokenResponse(body: unknown): InstagramLongToken | null {
  if (!body || typeof body !== "object") return null;
  const t = body as Record<string, unknown>;
  const accessToken = str(t.access_token);
  if (!accessToken) return null;
  const expiresIn = typeof t.expires_in === "number" && t.expires_in > 0 ? t.expires_in : null;
  return { accessToken, expiresIn };
}

export type InstagramProfile = {
  userId: string;
  username: string | null;
  /** "BUSINESS" or "MEDIA_CREATOR" for a professional account. */
  accountType: string | null;
};

/** GET /me?fields=user_id,username,account_type. Flat, or wrapped in data[0] as the docs show. */
export function parseMeResponse(body: unknown): InstagramProfile | null {
  if (!body || typeof body !== "object") return null;
  const root = body as Record<string, unknown>;
  const inner = Array.isArray(root.data) ? root.data[0] : root;
  if (!inner || typeof inner !== "object") return null;
  const me = inner as Record<string, unknown>;
  const userId = str(me.user_id) ?? str(me.id);
  if (!userId) return null;
  return { userId, username: str(me.username), accountType: str(me.account_type) };
}

/** Whether the basic permission (the one every call needs) was granted. An unknown list is not held against the token. */
export function hasBasicPermission(permissions: string[]): boolean {
  return permissions.length === 0 || permissions.includes("instagram_business_basic");
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Refresh a long-lived token when it has under 10 days left. Instagram only
 * refreshes a token that is still valid and at least 24 hours old.
 */
export function shouldRefresh(input: { expiresAt: Date; updatedAt: Date | null; now: Date }): boolean {
  const left = input.expiresAt.getTime() - input.now.getTime();
  if (left <= 0 || left > 10 * DAY_MS) return false;
  if (input.updatedAt && input.now.getTime() - input.updatedAt.getTime() < DAY_MS) return false;
  return true;
}

/** Short reason from an Instagram error body, for logs only (never shown, never the body itself). */
export function instagramErrorReason(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const root = body as Record<string, unknown>;
  const e = (root.error && typeof root.error === "object" ? root.error : root) as Record<string, unknown>;
  const parts = [str(e.type) ?? str(e.error_type), str(e.code), str(e.error_subcode)]
    .filter(Boolean)
    .join(":");
  const message = str(e.message) ?? str(e.error_message);
  const reason = [parts, message ? message.slice(0, 160) : null].filter(Boolean).join(" ");
  return reason || null;
}
