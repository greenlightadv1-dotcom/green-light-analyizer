import { createHmac, createPrivateKey, randomBytes, sign, timingSafeEqual } from "node:crypto";

/**
 * Sign in / sign up with Google or Apple (owner request, 2026-12-13): the
 * pure rules, tested in federated-core.test.ts. The server half (token
 * exchange, account lookup, session) is federated.ts.
 *
 * Supabase Auth's own OAuth sign-in is NOT used: it would create an account
 * for any new address, and public sign-up stays off in this product (§4).
 * Instead the app runs the OpenID Connect code flow itself, reads the verified
 * address from the ID token, and opens a Supabase session for an account that
 * already exists (or that Get Started has just created as pending).
 */

export const FEDERATED_PROVIDERS = ["google", "apple"] as const;
export type FederatedProvider = (typeof FEDERATED_PROVIDERS)[number];
export function isFederatedProvider(v: unknown): v is FederatedProvider {
  return typeof v === "string" && (FEDERATED_PROVIDERS as readonly string[]).includes(v);
}

export type FederatedIntent = "signin" | "signup";
/** Mirrors JOURNEYS in lib/access-requests.ts (federated-core.test.ts checks it). */
export const SIGNUP_JOURNEYS = ["creator", "company", "company_representative"] as const;
export type SignupJourney = (typeof SIGNUP_JOURNEYS)[number];
export function isSignupJourney(v: unknown): v is SignupJourney {
  return typeof v === "string" && (SIGNUP_JOURNEYS as readonly string[]).includes(v);
}

export type FederatedEnv = Partial<
  Record<
    | "AUTH_PROVIDERS"
    | "GOOGLE_OAUTH_CLIENT_ID"
    | "GOOGLE_OAUTH_CLIENT_SECRET"
    | "APPLE_CLIENT_ID"
    | "APPLE_TEAM_ID"
    | "APPLE_KEY_ID"
    | "APPLE_PRIVATE_KEY"
    | "NEXT_PUBLIC_APP_URL",
    string | undefined
  >
>;

/**
 * Which buttons to show. A provider is offered only when the operator listed
 * it in AUTH_PROVIDERS (so nothing appears before its redirect address is
 * registered with Google or Apple) AND its keys are set here.
 */
export function enabledProviders(env: FederatedEnv): FederatedProvider[] {
  const listed = new Set((env.AUTH_PROVIDERS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
  if (!env.NEXT_PUBLIC_APP_URL) return [];
  const out: FederatedProvider[] = [];
  if (listed.has("google") && env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET) out.push("google");
  if (listed.has("apple") && env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY) out.push("apple");
  return out;
}

/** Same-origin path only: "//host" and "/\host" start with "/" but leave the site. */
export function safeNext(next: unknown, fallback = "/dashboard"): string {
  return typeof next === "string" && /^\/(?![/\\])/.test(next) && next.length <= 300 ? next : fallback;
}

export type FederatedState = {
  p: FederatedProvider;
  i: FederatedIntent;
  /** The account type chosen on Get Started (sign-up only). */
  j?: SignupJourney;
  /** Where to go after signing in (sign-in only). */
  n?: string;
  /** Get Started only: the Terms and Privacy box was ticked before leaving for the provider. */
  c?: 1;
  /** Echoed in the ID token, and kept in an httpOnly cookie to bind the flow to this browser. */
  nonce: string;
  ts: number;
};

const STATE_MAX_AGE_MS = 10 * 60 * 1000;

export function newNonce(): string {
  return randomBytes(18).toString("base64url");
}

export function signFederatedState(payload: FederatedState, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", `federated:${secret}`).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

/** The payload of a validly signed, recent state, or null. */
export function readFederatedState(state: unknown, secret: string, now = Date.now()): FederatedState | null {
  if (typeof state !== "string" || state.length > 2000) return null;
  const [encoded, signature] = state.split(".");
  if (!encoded || !signature) return null;
  const expected = createHmac("sha256", `federated:${secret}`).update(encoded).digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as FederatedState;
    if (!isFederatedProvider(p.p)) return null;
    if (p.i !== "signin" && p.i !== "signup") return null;
    if (p.i === "signup" && !isSignupJourney(p.j)) return null;
    if (typeof p.nonce !== "string" || p.nonce.length < 16) return null;
    if (typeof p.ts !== "number" || now - p.ts > STATE_MAX_AGE_MS || p.ts > now + 60_000) return null;
    return p;
  } catch {
    return null;
  }
}

export function nonceMatches(a: unknown, b: unknown): boolean {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function googleAuthorizeUrl({ clientId, redirectUri, state, nonce }: { clientId: string; redirectUri: string; state: string; nonce: string }): string {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", clientId);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  // Basic sign-in scopes only: no YouTube or Gmail access is asked for here.
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("state", state);
  u.searchParams.set("nonce", nonce);
  u.searchParams.set("prompt", "select_account");
  return u.toString();
}

export function appleAuthorizeUrl({ clientId, redirectUri, state, nonce }: { clientId: string; redirectUri: string; state: string; nonce: string }): string {
  const u = new URL("https://appleid.apple.com/auth/authorize");
  u.searchParams.set("client_id", clientId);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  // Asking for name or email makes Apple post the answer back (form_post).
  u.searchParams.set("response_mode", "form_post");
  u.searchParams.set("scope", "name email");
  u.searchParams.set("state", state);
  u.searchParams.set("nonce", nonce);
  return u.toString();
}

/**
 * Apple's client secret: a short-lived ES256 JWT signed with the .p8 key
 * from the Apple Developer account. Built per request; never stored.
 */
export function appleClientSecret({ teamId, keyId, clientId, privateKeyPem, now = Date.now() }: { teamId: string; keyId: string; clientId: string; privateKeyPem: string; now?: number }): string {
  const iat = Math.floor(now / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "ES256", kid: keyId })).toString("base64url");
  const body = Buffer.from(JSON.stringify({ iss: teamId, iat, exp: iat + 300, aud: "https://appleid.apple.com", sub: clientId })).toString("base64url");
  // Vercel stores a multi-line key with literal "\n"; restore the line breaks.
  const pem = privateKeyPem.includes("\\n") ? privateKeyPem.replace(/\\n/g, "\n") : privateKeyPem;
  const signature = sign("sha256", Buffer.from(`${header}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${header}.${body}.${signature}`;
}

export function decodeJwtPayload(token: unknown): Record<string, unknown> | null {
  if (typeof token !== "string") return null;
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const v = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export type IdentityClaims = { sub: string; email: string; name: string | null };
export type ClaimProblem = "issuer" | "audience" | "expired" | "nonce" | "email" | "unverified" | "subject";

const ISSUERS: Record<FederatedProvider, string[]> = {
  google: ["https://accounts.google.com", "accounts.google.com"],
  apple: ["https://appleid.apple.com"],
};

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,63}$/;

/**
 * Checks an ID token's claims. The token comes straight from the provider's
 * token endpoint over TLS, in exchange for our code and client secret, so its
 * origin is already established (OpenID Connect Core 3.1.3.7, point 6); what
 * is checked here is that it was issued to us, for this sign-in, recently,
 * and for an address the provider itself verified.
 */
export function checkIdToken(
  provider: FederatedProvider,
  payload: Record<string, unknown> | null,
  { clientId, nonce, now = Date.now() }: { clientId: string; nonce: string; now?: number },
): { ok: true; claims: IdentityClaims } | { ok: false; problem: ClaimProblem } {
  if (!payload) return { ok: false, problem: "issuer" };
  if (!ISSUERS[provider].includes(String(payload.iss))) return { ok: false, problem: "issuer" };
  const aud = payload.aud;
  if (!(aud === clientId || (Array.isArray(aud) && aud.includes(clientId)))) return { ok: false, problem: "audience" };
  if (typeof payload.exp !== "number" || payload.exp * 1000 < now - 30_000) return { ok: false, problem: "expired" };
  if (!nonceMatches(payload.nonce, nonce)) return { ok: false, problem: "nonce" };
  if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 255) return { ok: false, problem: "subject" };
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL.test(email)) return { ok: false, problem: "email" };
  // Google and Apple send true or "true".
  if (payload.email_verified !== true && payload.email_verified !== "true") return { ok: false, problem: "unverified" };
  const name = typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 120) : null;
  return { ok: true, claims: { sub: payload.sub, email, name } };
}

/** Apple sends the person's name once, as JSON in the posted `user` field. */
export function appleNameFromPost(user: unknown): string | null {
  if (typeof user !== "string" || user.length > 2000) return null;
  try {
    const v = JSON.parse(user) as { name?: { firstName?: unknown; lastName?: unknown } };
    const parts = [v?.name?.firstName, v?.name?.lastName].filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim());
    return parts.length ? parts.join(" ").slice(0, 120) : null;
  } catch {
    return null;
  }
}

/** Why a sign-in came back to the login page; each maps to `authFlow.errors.<reason>`. */
export const FEDERATED_ERRORS = ["denied", "expired", "failed", "no_account", "unavailable", "blocked", "rate_limited", "consent"] as const;
export type FederatedError = (typeof FEDERATED_ERRORS)[number];
export function isFederatedError(v: unknown): v is FederatedError {
  return typeof v === "string" && (FEDERATED_ERRORS as readonly string[]).includes(v);
}
