import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Two-factor recovery codes (2026-12-22, owner-requested): the pure rules,
 * tested in recovery-codes.test.ts. The server half is recovery-codes-server.ts.
 *
 * When two-factor sign-in is turned on, the person gets ten one-time codes to
 * keep somewhere safe. If the phone with the authenticator app is lost, one
 * code on the sign-in's code page turns two-factor off for the account (the
 * person then signs in as usual and can turn it on again with a new phone).
 *
 * A code is 10 characters from a 31-symbol alphabet without look-alikes
 * (no 0/O, 1/I/L), shown as two groups of five: about 49 bits, far beyond
 * guessing under the mfa_verify rate limit. Only a keyed hash, bound to the account,
 * is stored; a stolen table cannot be replayed against another account.
 */

export const RECOVERY_CODE_COUNT = 10;
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const GROUP = 5;

/** One new code, e.g. "K7MQX-3HPRA". */
export function generateRecoveryCode(): string {
  // 256 is not a multiple of 31, so the top bytes are skipped to keep every
  // symbol equally likely.
  const limit = 256 - (256 % ALPHABET.length);
  let out = "";
  while (out.length < GROUP * 2) {
    for (const b of randomBytes(16)) {
      if (b < limit && out.length < GROUP * 2) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return `${out.slice(0, GROUP)}-${out.slice(GROUP)}`;
}

export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  const codes = new Set<string>();
  while (codes.size < count) codes.add(generateRecoveryCode());
  return [...codes];
}

/**
 * What the person typed, in the stored form ("K7MQX3HPRA"), or null when it
 * cannot be a code. Spaces, dashes and lower case are forgiven.
 */
export function normalizeRecoveryCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const v = input.toUpperCase().replace(/[\s\-_–—]+/g, "");
  if (v.length !== GROUP * 2) return null;
  for (const ch of v) if (!ALPHABET.includes(ch)) return null;
  return v;
}

/** Keyed hash of a normalized code, bound to the account it belongs to. */
export function hashRecoveryCode(normalized: string, userId: string, key: string): string {
  return createHmac("sha256", key).update(`green-light/mfa-recovery/v1|${userId}|${normalized}`).digest("hex");
}

export function recoveryHashesMatch(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}
