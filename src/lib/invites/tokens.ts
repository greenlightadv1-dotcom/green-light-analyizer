import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Keyed hashes and "stop invitations" tokens for lib/invites (server only in
 * practice; kept apart from rules.ts so the dialog never pulls in node:crypto).
 * The key is the service role key, the same arrangement as the two-factor
 * recovery codes.
 */

/** Keyed hash of a normalized address: what the database keeps instead of it. */
export function inviteAddressHash(email: string, key: string): string {
  return createHmac("sha256", key).update(`green-light/invite/v1|${email}`).digest("hex");
}

function stopSignature(hash: string, key: string): string {
  return createHmac("sha256", key).update(`green-light/invite-stop/v1|${hash}`).digest("hex").slice(0, 32);
}

/** The token in an email's "stop these invitations" link. */
export function stopToken(hash: string, key: string): string {
  return `${hash}.${stopSignature(hash, key)}`;
}

/** The address hash a stop token stands for, or null when it was not made by us. */
export function readStopToken(token: unknown, key: string): string | null {
  if (typeof token !== "string") return null;
  const match = /^([0-9a-f]{64})\.([0-9a-f]{32})$/.exec(token);
  if (!match) return null;
  const expected = Buffer.from(stopSignature(match[1], key), "hex");
  const given = Buffer.from(match[2], "hex");
  return expected.length === given.length && timingSafeEqual(expected, given) ? match[1] : null;
}

