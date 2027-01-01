/**
 * Instagram API with Unified Login (Meta, for newer apps).
 *
 * The creator opens Meta's login dialog and can sign in with their Instagram
 * account itself (or Facebook). No Facebook Page is needed; the Instagram
 * account must be a professional one (Creator or Business). Meta created this
 * for apps made after Instagram Login was closed to new apps, which is the
 * case for Green Light's app ("API setup with Instagram login is not available
 * for newer apps").
 *
 * The dialog is Facebook Login for Business driven by a configuration
 * (config_id) made in the App Dashboard: the configuration, not a scope list,
 * decides the permissions. The code is exchanged with the Meta app's own id
 * and secret for a Business Integration System User access token, and the
 * shared Instagram accounts are read from /me/assigned_instagram_accounts.
 * Reads go to graph.facebook.com with the instagram_* permissions
 * (instagram_basic, instagram_manage_insights).
 *
 * Pure (no fetch, no env, no server-only) so it is unit-tested directly
 * (instagram-unified.test.ts). The network half is instagram.ts.
 *
 * Source, read 2027-01-01: developers.facebook.com, Instagram Platform >
 * Instagram API with Unified Login > Get started (login URL, code exchange,
 * assigned_instagram_accounts) and Eligibility and troubleshooting
 * (prompt=login shows the Instagram option to someone signed in to Facebook).
 */

export const UNIFIED_LOGIN_URL = "https://www.facebook.com/dialog/oauth";

export function buildUnifiedLoginUrl(input: {
  appId: string;
  configId: string;
  redirectUri: string;
  state: string;
}): string {
  const params = new URLSearchParams({
    client_id: input.appId,
    config_id: input.configId,
    redirect_uri: input.redirectUri,
    response_type: "code",
    // Meta's own generated login URL for the configuration carries this, so
    // response_type=code is honoured rather than the configuration's default.
    override_default_response_type: "true",
    state: input.state,
    // Always offer both Instagram and Facebook sign-in, even to someone
    // already signed in to Facebook in this browser.
    prompt: "login",
  });
  return `${UNIFIED_LOGIN_URL}?${params.toString()}`;
}

function str(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value;
  // Instagram ids are large numbers; accept one rather than fail.
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

export type UnifiedToken = {
  accessToken: string;
  /** Seconds; null when Meta gives none (a "Never" expiry configuration). */
  expiresIn: number | null;
};

/** GET graph.facebook.com/<v>/oauth/access_token → { access_token, token_type, expires_in? }. */
export function parseUnifiedTokenResponse(body: unknown): UnifiedToken | null {
  if (!body || typeof body !== "object") return null;
  const t = body as Record<string, unknown>;
  const accessToken = str(t.access_token);
  if (!accessToken) return null;
  const expiresIn = typeof t.expires_in === "number" && t.expires_in > 0 ? t.expires_in : null;
  return { accessToken, expiresIn };
}

export type AssignedInstagramAccount = { id: string; username: string | null };

/** GET /me/assigned_instagram_accounts?fields=id,username → { data: [{ id, username }], paging }. */
export function parseAssignedAccounts(body: unknown): AssignedInstagramAccount[] {
  const data = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];
  const accounts: AssignedInstagramAccount[] = [];
  for (const row of data) {
    const id = str((row as { id?: unknown } | null)?.id);
    if (!id || !/^\d+$/.test(id)) continue;
    accounts.push({ id, username: str((row as { username?: unknown }).username) });
  }
  return accounts;
}

/**
 * A "Never" expiry configuration returns no expires_in. oauth_connections
 * needs a date, so such a token is stored as valid for ten years; the creator
 * reconnects if Meta revokes it sooner (app removed, account moved).
 */
export const NEVER_EXPIRES_SECONDS = 10 * 365 * 24 * 60 * 60;

export function expiresInSeconds(token: UnifiedToken): number {
  return token.expiresIn ?? NEVER_EXPIRES_SECONDS;
}

/** Short reason from a Graph API error body, for logs only (never shown, never the body itself). */
export function graphErrorReason(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const root = body as Record<string, unknown>;
  const e = (root.error && typeof root.error === "object" ? root.error : root) as Record<string, unknown>;
  const parts = [str(e.type) ?? str(e.error_type), str(e.code), str(e.error_subcode)].filter(Boolean).join(":");
  const message = str(e.message) ?? str(e.error_message);
  const reason = [parts, message ? message.slice(0, 160) : null].filter(Boolean).join(" ");
  return reason || null;
}
