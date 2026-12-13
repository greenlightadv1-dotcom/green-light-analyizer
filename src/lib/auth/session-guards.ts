/**
 * Small, runtime-neutral rules the proxy applies to every signed-in request
 * (Web Crypto and atob only, no Node APIs). Tested in session-guards.test.ts.
 *
 * 1. Federated marker. A Google or Apple sign-in opens its Supabase session
 *    with a one-time link the server makes for itself (federated.ts), so the
 *    session's `amr` reads "otp"/"magiclink", the same as a password-recovery
 *    session, which the proxy confines to /reset-password. The callback sets
 *    an httpOnly cookie holding an HMAC of that session's id; a session with
 *    a matching cookie is a sign-in, not a recovery. The cookie cannot be made
 *    without the server secret, and it only matches its own session.
 *
 * 2. Two-factor gate. An account with a verified authenticator factor must
 *    reach assurance level aal2 (password or Google/Apple, then the 6-digit
 *    code) before anything but the code page is reachable.
 */

export const FEDERATED_MARK_COOKIE = "gl_fsm";
export const TWO_FACTOR_PATH = "/login/two-factor";

function payloadOf(token: string | null | undefined): Record<string, unknown> | null {
  if (!token) return null;
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const v = JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The session id of an access token the caller has already verified. */
export function sessionIdFromAccessToken(token: string | null | undefined): string | null {
  const v = payloadOf(token)?.session_id;
  return typeof v === "string" && v ? v : null;
}

/** "aal1" | "aal2" from a verified access token, else null. */
export function aalFromAccessToken(token: string | null | undefined): "aal1" | "aal2" | null {
  const v = payloadOf(token)?.aal;
  return v === "aal1" || v === "aal2" ? v : null;
}

function toBase64Url(bytes: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function federatedMark(sessionId: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`federated-session:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toBase64Url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(sessionId)));
}

export async function isFederatedSession(cookieValue: string | null | undefined, accessToken: string | null | undefined, secret: string | null | undefined): Promise<boolean> {
  if (!cookieValue || !secret) return false;
  const sessionId = sessionIdFromAccessToken(accessToken);
  if (!sessionId) return false;
  const expected = await federatedMark(sessionId, secret);
  if (expected.length !== cookieValue.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ cookieValue.charCodeAt(i);
  return diff === 0;
}

type FactorLike = { status?: unknown; factor_type?: unknown } | null | undefined;

/** True when the account has at least one verified second factor. */
export function hasVerifiedFactor(factors: readonly FactorLike[] | null | undefined): boolean {
  return Array.isArray(factors) && factors.some((f) => f?.status === "verified");
}

/** The session has not yet passed the 6-digit check its account requires. */
export function needsSecondFactor(factors: readonly FactorLike[] | null | undefined, aal: "aal1" | "aal2" | null): boolean {
  return hasVerifiedFactor(factors) && aal !== "aal2";
}

/** Paths a signed-in, not-yet-checked session may still reach. */
export function secondFactorExempt(pathname: string): boolean {
  return pathname === TWO_FACTOR_PATH || pathname.startsWith("/auth/");
}
