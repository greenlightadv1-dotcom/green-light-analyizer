import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * The pure half of the Claude connector's sign-in (CLAUDE.md §46): OAuth 2.1
 * with PKCE, as Anthropic's connector docs ask for
 * (claude.com/docs/connectors/building/authentication). No network, no
 * database, so every rule here is unit-tested (oauth-core.test.ts).
 *
 * Shape of the flow:
 * - Claude reads /.well-known/oauth-protected-resource (from the 401 on /mcp),
 *   then /.well-known/oauth-authorization-server.
 * - Claude registers itself at /oauth/register (Dynamic Client Registration,
 *   RFC 7591). Registration is STATELESS: the client id is the registration
 *   itself, signed with a server key, so the directory's traffic cannot fill
 *   a table with clients, and nothing is written until a person presses Allow.
 * - The person signs in to Green Light and presses Allow on /oauth/consent.
 *   That writes one grant row (0063) holding a hash of a one-time code.
 * - Claude swaps the code (with its PKCE verifier) for an access token and a
 *   refresh token at /oauth/token. Access tokens are short signed tokens
 *   naming the grant; refresh tokens are random, stored as a hash and rotated
 *   on every use, and a reused one revokes the connection.
 *
 * Only redirect addresses that belong to Claude are accepted (Claude's hosted
 * callback, and a loopback address for Claude Code and local test tools), so
 * a stranger cannot register a look-alike app that sends a Green Light
 * sign-in to their own site.
 */

// --- constants ---------------------------------------------------------------

export const MCP_PATH = "/mcp";
export const SCOPE = "read";
export const CODE_TTL_MS = 10 * 60_000;
export const ACCESS_TTL_SECONDS = 60 * 60;
export const REFRESH_TTL_MS = 60 * 86_400_000;
/** The hosted Claude apps (web, desktop, mobile, Cowork) all use this one callback. */
export const CLAUDE_CALLBACKS = ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"] as const;
const MAX_REDIRECTS = 5;
const MAX_REDIRECT_LENGTH = 500;
const MAX_CLIENT_NAME = 100;

// --- encoding and keys -------------------------------------------------------

export function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function fromB64url(input: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]*$/.test(input)) return null;
  return Buffer.from(input, "base64url");
}

/** A key for one purpose, derived from the service role key (the same pattern as analysis-quote.ts). */
export function deriveKey(serviceRoleKey: string | undefined, label: "client" | "access"): Buffer | null {
  if (!serviceRoleKey) return null;
  return createHmac("sha256", serviceRoleKey).update(`green-light/mcp-oauth/${label}/v1`).digest();
}

function mac(key: Buffer, data: string): string {
  return createHmac("sha256", key).update(data).digest("base64url");
}

function sameString(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** A random secret for a code or refresh token: 32 bytes, URL-safe. */
export function randomToken(): string {
  return b64url(randomBytes(32));
}

/** What the database keeps instead of a code or refresh token. */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

// --- the server's own addresses ----------------------------------------------

/**
 * The origins this server answers for: the site's canonical address and its
 * www / bare-domain twin, since a person may type either into Claude.
 * Anything else (a preview deployment's address) gets the canonical one.
 */
export function allowedOrigins(siteUrl: string): string[] {
  const url = new URL(siteUrl);
  const origin = url.origin;
  const host = url.hostname;
  if (host === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return [origin];
  const twin = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
  return [origin, `${url.protocol}//${twin}${url.port ? `:${url.port}` : ""}`];
}

/** The origin to describe in metadata for a request that arrived at `requestOrigin`. */
export function publicOrigin(requestOrigin: string, siteUrl: string): string {
  const allowed = allowedOrigins(siteUrl);
  return allowed.includes(requestOrigin) ? requestOrigin : allowed[0];
}

/**
 * The connector address to show people: the origin this site is actually
 * served on, read from the request's host. One of the two twins redirects to
 * the other at the edge (greenlightadvs.com → www), and Claude's connector
 * check does not follow a redirect, so the address must be the serving one.
 * A host that is not one of ours falls back to the configured origin.
 */
export function connectorOrigin(host: string | null, siteUrl: string): string {
  const allowed = allowedOrigins(siteUrl);
  if (!host) return allowed[0];
  const local = /^(localhost|\d+\.\d+\.\d+\.\d+)(:\d+)?$/.test(host);
  const candidate = `${local ? "http" : "https"}://${host.toLowerCase()}`;
  return allowed.includes(candidate) ? candidate : allowed[0];
}

/** RFC 9728 protected resource metadata. `resource` is exactly the URL a person enters in Claude. */
export function protectedResourceMetadata(origin: string) {
  return {
    resource: `${origin}${MCP_PATH}`,
    authorization_servers: [origin],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "Green Light",
    resource_documentation: `${origin}/claude`,
  };
}

/** RFC 8414 authorization server metadata. */
export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    revocation_endpoint: `${origin}/oauth/revoke`,
    scopes_supported: [SCOPE],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    service_documentation: `${origin}/claude`,
  };
}

/** The WWW-Authenticate value on a 401 from /mcp (the start of every sign-in). */
export function wwwAuthenticate(origin: string, error?: "invalid_token"): string {
  const meta = `${origin}/.well-known/oauth-protected-resource`;
  return error
    ? `Bearer error="${error}", resource_metadata="${meta}"`
    : `Bearer resource_metadata="${meta}"`;
}

// --- redirect addresses ------------------------------------------------------

function loopback(uri: URL): boolean {
  return uri.protocol === "http:" && (uri.hostname === "localhost" || uri.hostname === "127.0.0.1" || uri.hostname === "[::1]");
}

/**
 * A redirect address a client may register: Claude's hosted callback, or a
 * loopback address (Claude Code uses http://localhost:<port>/callback; the
 * MCP Inspector uses a loopback address too). Nothing else.
 */
export function isAllowedRedirect(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length > MAX_REDIRECT_LENGTH) return false;
  if ((CLAUDE_CALLBACKS as readonly string[]).includes(raw)) return true;
  let uri: URL;
  try {
    uri = new URL(raw);
  } catch {
    return false;
  }
  return loopback(uri) && !uri.username && !uri.password && !uri.hash;
}

/**
 * Whether the redirect in an authorization request matches one the client
 * registered. Exact match, except that a loopback address matches on any port
 * (RFC 8252 §7.3; Claude Code picks a new port each session).
 */
export function redirectMatches(registered: readonly string[], requested: string): boolean {
  if (registered.includes(requested)) return true;
  let req: URL;
  try {
    req = new URL(requested);
  } catch {
    return false;
  }
  if (!loopback(req)) return false;
  return registered.some((r) => {
    try {
      const reg = new URL(r);
      return loopback(reg) && reg.hostname === req.hostname && reg.pathname === req.pathname && reg.search === req.search;
    } catch {
      return false;
    }
  });
}

/** The host to show on the consent screen, as the MCP spec asks. */
export function redirectHost(uri: string): string {
  try {
    return new URL(uri).host;
  } catch {
    return uri;
  }
}

// --- stateless client registration (RFC 7591) ---------------------------------

export type RegisteredClient = { redirect_uris: string[]; client_name: string; iat: number };

export type RegistrationResult =
  | { ok: true; client: RegisteredClient }
  | { ok: false; error: "invalid_redirect_uri" | "invalid_client_metadata"; description: string };

/** Validates a registration request body. Only public clients (no secret) are issued. */
export function readRegistration(body: unknown, now: Date = new Date()): RegistrationResult {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "invalid_client_metadata", description: "The body must be a JSON object." };
  }
  const b = body as Record<string, unknown>;
  const uris = b.redirect_uris;
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > MAX_REDIRECTS) {
    return { ok: false, error: "invalid_redirect_uri", description: `redirect_uris must list 1 to ${MAX_REDIRECTS} addresses.` };
  }
  for (const uri of uris) {
    if (!isAllowedRedirect(uri)) {
      return {
        ok: false,
        error: "invalid_redirect_uri",
        description: "Only Claude's callback (https://claude.ai/api/mcp/auth_callback) and loopback addresses are accepted.",
      };
    }
  }
  const method = b.token_endpoint_auth_method;
  if (method !== undefined && method !== "none") {
    return { ok: false, error: "invalid_client_metadata", description: "Only public clients are supported: token_endpoint_auth_method must be \"none\"." };
  }
  const grants = b.grant_types;
  if (grants !== undefined && (!Array.isArray(grants) || grants.some((g) => g !== "authorization_code" && g !== "refresh_token"))) {
    return { ok: false, error: "invalid_client_metadata", description: "Only the authorization_code and refresh_token grant types are supported." };
  }
  const name = typeof b.client_name === "string" ? b.client_name.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, MAX_CLIENT_NAME) : "";
  return { ok: true, client: { redirect_uris: [...new Set(uris as string[])], client_name: name || "Claude", iat: Math.floor(now.getTime() / 1000) } };
}

const CLIENT_PREFIX = "glc_";

/** The client id is the registration itself, signed. */
export function signClient(key: Buffer, client: RegisteredClient): string {
  const body = b64url(JSON.stringify(client));
  return `${CLIENT_PREFIX}${body}.${mac(key, `client.${body}`)}`;
}

export function verifyClient(key: Buffer, clientId: unknown): RegisteredClient | null {
  if (typeof clientId !== "string" || clientId.length > 4096 || !clientId.startsWith(CLIENT_PREFIX)) return null;
  const [body, sig, extra] = clientId.slice(CLIENT_PREFIX.length).split(".");
  if (!body || !sig || extra !== undefined) return null;
  if (!sameString(sig, mac(key, `client.${body}`))) return null;
  const raw = fromB64url(body);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw.toString("utf8")) as RegisteredClient;
    if (!Array.isArray(parsed.redirect_uris) || !parsed.redirect_uris.every(isAllowedRedirect)) return null;
    if (typeof parsed.client_name !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

// --- authorization request -----------------------------------------------------

export type AuthorizeRequest = {
  clientId: string;
  clientName: string;
  redirectUri: string;
  codeChallenge: string;
  state: string | null;
  resource: string;
};

export type AuthorizeCheck =
  /** Safe to send the person back to the client with an answer. */
  | { ok: true; request: AuthorizeRequest }
  /** The redirect is known, so the error goes back to the client. */
  | { ok: false; redirect: string; state: string | null; error: string; description: string }
  /** The client or redirect is not trustworthy: show the error here, never redirect. */
  | { ok: false; redirect: null; error: string; description: string };

const PKCE_CHALLENGE = /^[A-Za-z0-9_-]{43,128}$/;

/**
 * Checks /oauth/authorize's query. `origins` are the server's own origins
 * (allowedOrigins); a `resource` parameter, when given, must name this
 * server's /mcp on one of them (RFC 8707).
 */
export function checkAuthorizeRequest(
  params: URLSearchParams,
  clientKey: Buffer,
  origins: readonly string[],
): AuthorizeCheck {
  const client = verifyClient(clientKey, params.get("client_id"));
  if (!client) return { ok: false, redirect: null, error: "invalid_client", description: "This app is not registered with Green Light. Remove the connector in Claude and add it again." };
  const redirectUri = params.get("redirect_uri") ?? (client.redirect_uris.length === 1 ? client.redirect_uris[0] : "");
  if (!redirectUri || !redirectMatches(client.redirect_uris, redirectUri)) {
    return { ok: false, redirect: null, error: "invalid_request", description: "The return address does not match the one this app registered." };
  }
  const state = params.get("state");
  const fail = (error: string, description: string): AuthorizeCheck => ({ ok: false, redirect: redirectUri, state, error, description });
  if (params.get("response_type") !== "code") return fail("unsupported_response_type", "response_type must be code.");
  const challenge = params.get("code_challenge") ?? "";
  if (!PKCE_CHALLENGE.test(challenge)) return fail("invalid_request", "A PKCE code_challenge is required.");
  if (params.get("code_challenge_method") !== "S256") return fail("invalid_request", "code_challenge_method must be S256.");
  const scope = params.get("scope");
  if (scope && !scope.split(/\s+/).filter(Boolean).every((s) => s === SCOPE)) return fail("invalid_scope", `The only scope is "${SCOPE}".`);
  const resources = origins.map((o) => `${o}${MCP_PATH}`);
  const requested = params.get("resource");
  if (requested && !resources.includes(requested.replace(/\/+$/, ""))) return fail("invalid_target", "resource must be this server's /mcp address.");
  return {
    ok: true,
    request: {
      clientId: params.get("client_id") as string,
      clientName: client.client_name,
      redirectUri,
      codeChallenge: challenge,
      state,
      resource: requested ? requested.replace(/\/+$/, "") : resources[0],
    },
  };
}

/** The address the person is sent back to, with the code or the error. */
export function redirectWith(redirectUri: string, params: Record<string, string | null | undefined>): string {
  const url = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, v);
  return url.toString();
}

// --- PKCE ---------------------------------------------------------------------

const PKCE_VERIFIER = /^[A-Za-z0-9\-._~]{43,128}$/;

export function pkceMatches(verifier: unknown, challenge: string): boolean {
  if (typeof verifier !== "string" || !PKCE_VERIFIER.test(verifier)) return false;
  return sameString(b64url(createHash("sha256").update(verifier).digest()), challenge);
}

// --- access tokens ------------------------------------------------------------

export type AccessClaims = { g: string; u: string; aud: string; iat: number; exp: number };

const ACCESS_PREFIX = "gla_";

export function signAccessToken(
  key: Buffer,
  claims: { grantId: string; userId: string; resource: string },
  now: Date = new Date(),
): { token: string; expiresIn: number } {
  const iat = Math.floor(now.getTime() / 1000);
  const body = b64url(JSON.stringify({ g: claims.grantId, u: claims.userId, aud: claims.resource, iat, exp: iat + ACCESS_TTL_SECONDS } satisfies AccessClaims));
  return { token: `${ACCESS_PREFIX}${body}.${mac(key, `access.${body}`)}`, expiresIn: ACCESS_TTL_SECONDS };
}

/**
 * The claims of a valid, unexpired access token whose audience is one of
 * `resources`, else null. The grant itself is checked against the database
 * by the caller, so a disconnected connection stops at once.
 */
export function verifyAccessToken(key: Buffer, token: string, resources: readonly string[], now: Date = new Date()): AccessClaims | null {
  if (!token.startsWith(ACCESS_PREFIX) || token.length > 2048) return null;
  const [body, sig, extra] = token.slice(ACCESS_PREFIX.length).split(".");
  if (!body || !sig || extra !== undefined) return null;
  if (!sameString(sig, mac(key, `access.${body}`))) return null;
  const raw = fromB64url(body);
  if (!raw) return null;
  try {
    const c = JSON.parse(raw.toString("utf8")) as AccessClaims;
    if (typeof c.g !== "string" || typeof c.u !== "string" || typeof c.aud !== "string" || typeof c.exp !== "number") return null;
    if (c.exp * 1000 <= now.getTime()) return null;
    if (!resources.includes(c.aud)) return null;
    return c;
  } catch {
    return null;
  }
}

/** The bearer token from an Authorization header, or null. Never from the URL. */
export function bearerToken(header: string | null): string | null {
  const m = header?.match(/^Bearer\s+([A-Za-z0-9._~+/=-]+)\s*$/i);
  return m ? m[1] : null;
}

// --- the request waiting for the person's Allow ---------------------------------

/**
 * /oauth/authorize checks the request, then keeps it in a short-lived signed
 * cookie while the person signs in (the login and two-factor pages keep only
 * a path, not a query string). The consent page reads it back.
 */
export const PENDING_COOKIE = "gl_mcp_authz";
export const PENDING_TTL_SECONDS = 15 * 60;

export function signPending(key: Buffer, request: AuthorizeRequest, now: Date = new Date()): string {
  const body = b64url(JSON.stringify({ ...request, exp: Math.floor(now.getTime() / 1000) + PENDING_TTL_SECONDS }));
  return `${body}.${mac(key, `pending.${body}`)}`;
}

export function verifyPending(key: Buffer, value: string | undefined | null, now: Date = new Date()): AuthorizeRequest | null {
  if (!value || value.length > 8192) return null;
  const [body, sig, extra] = value.split(".");
  if (!body || !sig || extra !== undefined) return null;
  if (!sameString(sig, mac(key, `pending.${body}`))) return null;
  const raw = fromB64url(body);
  if (!raw) return null;
  try {
    const p = JSON.parse(raw.toString("utf8")) as AuthorizeRequest & { exp?: number };
    if (typeof p.exp !== "number" || p.exp * 1000 <= now.getTime()) return null;
    if (typeof p.clientId !== "string" || typeof p.redirectUri !== "string" || typeof p.codeChallenge !== "string" || typeof p.resource !== "string") return null;
    // The client must still verify: a key rotation voids pending requests too.
    if (!verifyClient(key, p.clientId) || !redirectMatches(verifyClient(key, p.clientId)!.redirect_uris, p.redirectUri)) return null;
    return { clientId: p.clientId, clientName: String(p.clientName ?? ""), redirectUri: p.redirectUri, codeChallenge: p.codeChallenge, state: p.state ?? null, resource: p.resource };
  } catch {
    return null;
  }
}
