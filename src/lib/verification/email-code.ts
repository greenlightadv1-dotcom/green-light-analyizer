import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/**
 * Email ownership proof for self-opened accounts (0049). A 6-digit code is
 * emailed to the profile's address; only its keyed hash is stored. Pure and
 * dependency-free so it can be tested without a database.
 */
export const CODE_TTL_MINUTES = 15;
export const MAX_CODE_ATTEMPTS = 5;
export const RESEND_COOLDOWN_SECONDS = 60;

export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function normalizeCode(input: string): string | null {
  const digits = input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s+/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}

export function hashCode(code: string, profileId: string, email: string, key: string): string {
  return createHmac("sha256", key).update(`green-light/email-code/v1|${profileId}|${email.toLowerCase()}|${code}`).digest("hex");
}

export function codesMatch(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

export function codeEmail(code: string) {
  return {
    title: "Confirm your email address",
    message: `Your Green Light confirmation code is ${code}. It works for ${CODE_TTL_MINUTES} minutes. If you did not create a Green Light account, ignore this email.`,
    ctaLabel: "Open verification",
    ctaUrl: "",
    tone: "info" as const,
  };
}
