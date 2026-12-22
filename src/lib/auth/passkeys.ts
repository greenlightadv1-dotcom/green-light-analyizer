/**
 * Passkey sign-in (2026-12-22, owner-requested): the pure rules, tested in
 * passkeys.test.ts. Runs in the browser and on the server alike.
 *
 * A passkey is Supabase Auth's own WebAuthn sign-in (experimental in
 * supabase-js ≥ 2.105, switched on per client in lib/supabase/client.ts): the
 * phone's or computer's lock (Face ID, fingerprint, device PIN, or a password
 * manager) proves the person, and Supabase keeps the public key. Nothing
 * secret reaches Green Light.
 *
 * - Added in Settings by someone already signed in; only existing accounts
 *   can have one, so public sign-up stays off.
 * - Sign in: the "Sign in with a passkey" button on /login. The session it
 *   opens goes through the same proxy gates as a password sign-in, so an
 *   account with two-factor on still enters its 6-digit code.
 * - Shown only when NEXT_PUBLIC_PASSKEYS is "on", which is set once Passkeys
 *   are switched on in the Supabase dashboard (Authentication → Passkeys,
 *   relying party greenlightadvs.com). Until then nothing changes.
 */

export function passkeysEnabled(flag: string | undefined = process.env.NEXT_PUBLIC_PASSKEYS): boolean {
  return (flag ?? "").trim().toLowerCase() === "on";
}

/** The dictionary key under authFlow.passkey.errors for a failed passkey call. */
export type PasskeyProblem = "cancelled" | "unsupported" | "disabled" | "exists" | "unknownKey" | "expired" | "tooMany" | "blocked" | "failed";

type ErrorLike = { code?: unknown; name?: unknown; message?: unknown; status?: unknown } | null | undefined;

/**
 * Supabase returns AuthError codes from its server and WebAuthnError codes
 * from the browser ceremony; the browser itself throws DOMExceptions
 * (NotAllowedError when the person closes the prompt). Provider text is never
 * shown to the person.
 */
export function passkeyProblem(error: ErrorLike): PasskeyProblem {
  const code = typeof error?.code === "string" ? error.code : "";
  const name = typeof error?.name === "string" ? error.name : "";
  const text = typeof error?.message === "string" ? error.message.toLowerCase() : "";
  switch (code) {
    case "passkey_disabled":
      return "disabled";
    case "webauthn_credential_exists":
    case "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED":
      return "exists";
    case "webauthn_credential_not_found":
      return "unknownKey";
    case "webauthn_challenge_expired":
    case "webauthn_challenge_not_found":
      return "expired";
    case "too_many_passkeys":
      return "tooMany";
    case "user_banned":
    case "email_not_confirmed":
    case "phone_not_confirmed":
      return "blocked";
    case "ERROR_CEREMONY_ABORTED":
      return "cancelled";
  }
  if (name === "NotAllowedError" || name === "AbortError" || /not allowed|cancel|abort|timed out/.test(text)) return "cancelled";
  if (name === "InvalidStateError") return "exists";
  if (name === "NotSupportedError" || /not supported|unsupported/.test(text)) return "unsupported";
  return "failed";
}

/** True when this browser can run a WebAuthn ceremony at all. */
export function browserHasPasskeys(win: unknown = typeof window === "undefined" ? undefined : window): boolean {
  const w = win as { PublicKeyCredential?: unknown; isSecureContext?: boolean } | undefined;
  return Boolean(w && typeof w.PublicKeyCredential === "function" && w.isSecureContext !== false);
}
