import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { siteUrl } from "@/lib/constants/site";
import { isCreatorLocked } from "@/lib/subscription";
import type { Profile } from "@/lib/auth";
import {
  CODE_TTL_MS,
  MCP_PATH,
  REFRESH_TTL_MS,
  SCOPE,
  allowedOrigins,
  bearerToken,
  deriveKey,
  pkceMatches,
  randomToken,
  sha256Hex,
  signAccessToken,
  verifyAccessToken,
  verifyClient,
  type AuthorizeRequest,
} from "./oauth-core";

/**
 * The database half of the connector's sign-in (oauth-core.ts is the pure
 * half). Every read and write is the service role against
 * public.mcp_oauth_grants (0063), always scoped by a grant id or a user id
 * that came from a verified token or the signed-in session, never from input.
 *
 * Nothing secret is logged: codes, tokens and hashes stay out of every log
 * line; a log names the grant id at most.
 */

export const GRANTS_TABLE = "mcp_oauth_grants";

export function clientKey(): Buffer | null {
  return deriveKey(process.env.SUPABASE_SERVICE_ROLE_KEY, "client");
}

export function accessKey(): Buffer | null {
  return deriveKey(process.env.SUPABASE_SERVICE_ROLE_KEY, "access");
}

export function serverOrigins(): string[] {
  return allowedOrigins(siteUrl());
}

export function serverResources(): string[] {
  return serverOrigins().map((o) => `${o}${MCP_PATH}`);
}

/** Why an account cannot use the connector right now, or null when it can. The same gates as loadApiSession(). */
export function accountBlock(profile: Pick<Profile, "role" | "banned_at" | "account_status" | "must_change_password" | "subscription_expires_at">): string | null {
  if (profile.banned_at) return "This Green Light account is closed or suspended.";
  if (profile.account_status && profile.account_status !== "active") return "This Green Light account is still waiting for approval.";
  if (profile.must_change_password) return "Sign in to greenlightadvs.com and set a new password first.";
  if (isCreatorLocked(profile)) return "Your Green Light subscription is not active. Renew it on greenlightadvs.com, then try again.";
  return null;
}

/** "The table is missing" (0063 not applied yet), so the UI can say the feature is not switched on. */
function missingTable(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /mcp_oauth_grants/.test(error.message ?? ""));
}

export class ConnectorNotReady extends Error {}

// --- Allow --------------------------------------------------------------------

/** The person pressed Allow: record the grant and return the one-time code. */
export async function createGrant(userId: string, request: AuthorizeRequest): Promise<string> {
  const code = randomToken();
  const admin = createAdminClient();
  const { error } = await admin.from(GRANTS_TABLE).insert({
    user_id: userId,
    client_id: request.clientId,
    client_name: request.clientName,
    redirect_uri: request.redirectUri,
    scope: SCOPE,
    resource: request.resource,
    code_hash: sha256Hex(code),
    code_challenge: request.codeChallenge,
    code_expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(),
  });
  if (error) {
    if (missingTable(error)) throw new ConnectorNotReady();
    log.error("mcp_oauth.grant_insert_failed", { error });
    throw new Error("grant_insert_failed");
  }
  return code;
}

// --- token endpoint -------------------------------------------------------------

export type TokenResponse = {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
};

export type TokenError = { error: "invalid_grant" | "invalid_client" | "invalid_request" | "server_error"; error_description: string; status: number };

type GrantRow = {
  id: string;
  user_id: string;
  client_id: string;
  redirect_uri: string;
  resource: string;
  code_challenge: string | null;
  code_expires_at: string | null;
  code_used_at: string | null;
  refresh_hash: string | null;
  refresh_expires_at: string | null;
  revoked_at: string | null;
};

const GRANT_COLUMNS = "id, user_id, client_id, redirect_uri, resource, code_challenge, code_expires_at, code_used_at, refresh_hash, refresh_expires_at, revoked_at";

/** A disconnected grant keeps which app it was and its dates; every hash is cleared (Privacy Policy §9). */
const REVOKED = () => ({
  revoked_at: new Date().toISOString(),
  refresh_hash: null,
  previous_refresh_hash: null,
  code_hash: null,
  code_challenge: null,
  refresh_expires_at: null,
});

async function revoke(grantId: string, reason: string) {
  const admin = createAdminClient();
  await admin.from(GRANTS_TABLE).update(REVOKED()).eq("id", grantId).is("revoked_at", null);
  log.warn("mcp_oauth.grant_revoked", { grant_id: grantId, reason });
}

async function profileAllowed(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("role, banned_at, account_status, must_change_password, subscription_expires_at")
    .eq("id", userId)
    .maybeSingle();
  return !!data && accountBlock(data as Profile) === null;
}

function issue(grant: Pick<GrantRow, "id" | "user_id" | "resource">, key: Buffer, refresh: string): TokenResponse {
  const access = signAccessToken(key, { grantId: grant.id, userId: grant.user_id, resource: grant.resource });
  return { access_token: access.token, token_type: "Bearer", expires_in: access.expiresIn, refresh_token: refresh, scope: SCOPE };
}

const bad = (error: TokenError["error"], error_description: string, status = 400): TokenError => ({ error, error_description, status });

/** grant_type=authorization_code. A code works once; a second use revokes the connection it made. */
export async function exchangeCode(form: URLSearchParams): Promise<TokenResponse | TokenError> {
  const cKey = clientKey();
  const aKey = accessKey();
  if (!cKey || !aKey) return bad("server_error", "The connector is not configured on this server.", 503);
  const code = form.get("code");
  const clientId = form.get("client_id");
  if (!code || !clientId) return bad("invalid_request", "code and client_id are required.");
  if (!verifyClient(cKey, clientId)) return bad("invalid_client", "Unknown client.", 401);

  const admin = createAdminClient();
  const { data, error } = await admin.from(GRANTS_TABLE).select(GRANT_COLUMNS).eq("code_hash", sha256Hex(code)).maybeSingle();
  if (error) {
    if (!missingTable(error)) log.error("mcp_oauth.code_lookup_failed", { error });
    return bad("server_error", "Sign-in is not available right now.", 503);
  }
  const grant = data as GrantRow | null;
  if (!grant || grant.revoked_at) return bad("invalid_grant", "The sign-in code is not valid.");
  if (grant.code_used_at) {
    await revoke(grant.id, "code_reused");
    return bad("invalid_grant", "The sign-in code was already used.");
  }
  if (!grant.code_expires_at || Date.parse(grant.code_expires_at) <= Date.now()) return bad("invalid_grant", "The sign-in code has expired. Connect again.");
  if (grant.client_id !== clientId) return bad("invalid_grant", "The sign-in code belongs to another client.");
  const redirect = form.get("redirect_uri");
  if (redirect !== null && redirect !== grant.redirect_uri) return bad("invalid_grant", "redirect_uri does not match the sign-in request.");
  if (!grant.code_challenge || !pkceMatches(form.get("code_verifier"), grant.code_challenge)) return bad("invalid_grant", "The PKCE code_verifier does not match.");
  if (!(await profileAllowed(grant.user_id))) return bad("invalid_grant", "This Green Light account cannot connect right now.");

  const refresh = randomToken();
  const { data: claimed, error: claimError } = await admin
    .from(GRANTS_TABLE)
    .update({
      code_used_at: new Date().toISOString(),
      refresh_hash: sha256Hex(refresh),
      refresh_expires_at: new Date(Date.now() + REFRESH_TTL_MS).toISOString(),
      last_used_at: new Date().toISOString(),
    })
    .eq("id", grant.id)
    .is("code_used_at", null)
    .is("revoked_at", null)
    .select("id");
  if (claimError) {
    log.error("mcp_oauth.code_claim_failed", { error: claimError, grant_id: grant.id });
    return bad("server_error", "Sign-in failed. Try again.", 500);
  }
  if (!claimed?.length) return bad("invalid_grant", "The sign-in code was already used.");
  return issue(grant, aKey, refresh);
}

/**
 * grant_type=refresh_token. The refresh token rotates on every use; the one
 * before it is remembered, and presenting it again revokes the connection
 * (someone else may hold a copy).
 */
export async function refreshTokens(form: URLSearchParams): Promise<TokenResponse | TokenError> {
  const cKey = clientKey();
  const aKey = accessKey();
  if (!cKey || !aKey) return bad("server_error", "The connector is not configured on this server.", 503);
  const token = form.get("refresh_token");
  const clientId = form.get("client_id");
  if (!token || !clientId) return bad("invalid_request", "refresh_token and client_id are required.");
  if (!verifyClient(cKey, clientId)) return bad("invalid_client", "Unknown client.", 401);
  const hash = sha256Hex(token);

  const admin = createAdminClient();
  const { data, error } = await admin.from(GRANTS_TABLE).select(GRANT_COLUMNS).eq("refresh_hash", hash).maybeSingle();
  if (error) {
    if (!missingTable(error)) log.error("mcp_oauth.refresh_lookup_failed", { error });
    return bad("server_error", "Sign-in is not available right now.", 503);
  }
  const grant = data as GrantRow | null;
  if (!grant) {
    const { data: reused } = await admin.from(GRANTS_TABLE).select("id").eq("previous_refresh_hash", hash).is("revoked_at", null).maybeSingle();
    if (reused) await revoke(reused.id as string, "refresh_reused");
    return bad("invalid_grant", "The refresh token is not valid. Connect again.");
  }
  if (grant.revoked_at) return bad("invalid_grant", "This connection was disconnected. Connect again.");
  if (grant.client_id !== clientId) return bad("invalid_grant", "The refresh token belongs to another client.");
  if (!grant.refresh_expires_at || Date.parse(grant.refresh_expires_at) <= Date.now()) return bad("invalid_grant", "The connection has expired. Connect again.");
  if (!(await profileAllowed(grant.user_id))) return bad("invalid_grant", "This Green Light account cannot connect right now.");

  const next = randomToken();
  const { data: rotated, error: rotateError } = await admin
    .from(GRANTS_TABLE)
    .update({
      refresh_hash: sha256Hex(next),
      previous_refresh_hash: hash,
      refresh_expires_at: new Date(Date.now() + REFRESH_TTL_MS).toISOString(),
      last_used_at: new Date().toISOString(),
    })
    .eq("id", grant.id)
    .eq("refresh_hash", hash)
    .is("revoked_at", null)
    .select("id");
  if (rotateError) {
    log.error("mcp_oauth.refresh_rotate_failed", { error: rotateError, grant_id: grant.id });
    return bad("server_error", "Refresh failed. Try again.", 500);
  }
  if (!rotated?.length) return bad("invalid_grant", "The refresh token was already used.");
  return issue(grant, aKey, next);
}

/** RFC 7009: revoke by refresh token (or ignore an unknown token, as the RFC asks). */
export async function revokeByToken(token: string): Promise<void> {
  const admin = createAdminClient();
  const hash = sha256Hex(token);
  const { data } = await admin.from(GRANTS_TABLE).select("id").eq("refresh_hash", hash).maybeSingle();
  if (data) {
    await revoke(data.id as string, "client_revoked");
    return;
  }
  const key = accessKey();
  const claims = key ? verifyAccessToken(key, token, serverResources()) : null;
  if (claims) await revoke(claims.g, "client_revoked");
}

// --- every /mcp call ------------------------------------------------------------

export type McpCaller = { grantId: string; profile: Profile };

export type CallerCheck =
  | { ok: true; caller: McpCaller }
  | { ok: false; status: 401; reason: "missing" | "invalid" }
  | { ok: false; status: 403 | 503; reason: string };

/**
 * The person behind a /mcp request: a valid access token, a live grant and an
 * account that may use Green Light right now. Each call re-checks the grant,
 * so Disconnect in Settings stops Claude immediately.
 */
export async function authenticateMcp(authorization: string | null): Promise<CallerCheck> {
  const token = bearerToken(authorization);
  if (!token) return { ok: false, status: 401, reason: "missing" };
  const key = accessKey();
  if (!key) return { ok: false, status: 503, reason: "The connector is not configured on this server." };
  const claims = verifyAccessToken(key, token, serverResources());
  if (!claims) return { ok: false, status: 401, reason: "invalid" };

  const admin = createAdminClient();
  const { data: grant, error } = await admin
    .from(GRANTS_TABLE)
    .select("id, user_id, revoked_at, last_used_at")
    .eq("id", claims.g)
    .maybeSingle();
  if (error) {
    if (!missingTable(error)) log.error("mcp_oauth.grant_lookup_failed", { error });
    return { ok: false, status: 503, reason: "Green Light is not reachable right now." };
  }
  if (!grant || grant.revoked_at || grant.user_id !== claims.u) return { ok: false, status: 401, reason: "invalid" };

  const { data: profile } = await admin.from("profiles").select("*").eq("id", claims.u).maybeSingle();
  if (!profile) return { ok: false, status: 401, reason: "invalid" };
  const block = accountBlock(profile as Profile);
  if (block) return { ok: false, status: 403, reason: block };

  // A light "last used" for the Settings list: at most one write per 10 minutes.
  const last = grant.last_used_at ? Date.parse(grant.last_used_at as string) : 0;
  if (Date.now() - last > 10 * 60_000) {
    void admin.from(GRANTS_TABLE).update({ last_used_at: new Date().toISOString() }).eq("id", grant.id).then(() => undefined, () => undefined);
  }
  return { ok: true, caller: { grantId: grant.id as string, profile: profile as Profile } };
}

// --- Settings ---------------------------------------------------------------------

export type ConnectionItem = { id: string; clientName: string; createdAt: string; lastUsedAt: string | null };

/** The person's own live connections, newest first. null when 0063 is not applied. */
export async function listConnections(userId: string): Promise<ConnectionItem[] | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from(GRANTS_TABLE)
    .select("id, client_name, created_at, last_used_at")
    .eq("user_id", userId)
    .is("revoked_at", null)
    .not("code_used_at", "is", null)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    if (!missingTable(error)) log.error("mcp_oauth.list_failed", { error });
    return null;
  }
  return (data ?? []).map((r) => ({
    id: r.id as string,
    clientName: (r.client_name as string) || "Claude",
    createdAt: r.created_at as string,
    lastUsedAt: (r.last_used_at as string | null) ?? null,
  }));
}

/** Disconnect one of the person's own connections. */
export async function disconnect(userId: string, grantId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from(GRANTS_TABLE)
    .update(REVOKED())
    .eq("id", grantId)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .select("id");
  if (error) {
    log.error("mcp_oauth.disconnect_failed", { error });
    return false;
  }
  return !!data?.length;
}
