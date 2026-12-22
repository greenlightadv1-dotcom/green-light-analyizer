"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { clearRecoveryCodes, replaceRecoveryCodes } from "@/lib/auth/recovery-codes-server";
import { log } from "@/lib/log";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { fail, OK, type ActionResult } from "@/lib/ui/action-result";

/**
 * Settings → Two-factor sign-in (2026-12-13). Supabase Auth's own TOTP
 * factors: an authenticator app (Google Authenticator, Microsoft
 * Authenticator, 1Password…) shows a 6-digit code that changes every 30
 * seconds. Once on, every sign-in (password, Google or Apple) asks for it
 * (proxy, session-guards.ts).
 *
 * Recovery codes (2026-12-22): turning it on also makes ten one-time codes,
 * shown once (recovery-codes.ts); one of them turns two-factor off from the
 * sign-in's code page if the phone is lost.
 */

const CODE = /^\d{6}$/;
function readCode(formData: FormData): string | null {
  const v = String(formData.get("code") ?? "").replace(/\s+/g, "");
  return CODE.test(v) ? v : null;
}

export type EnrollState =
  | { status: "idle" }
  | { status: "ready"; factorId: string; qr: string; secret: string }
  | { status: "error"; errorKey: string };

/** Starts setup: a new, not-yet-verified factor with its QR code. */
export async function startTwoFactor(): Promise<EnrollState> {
  await requireProfile();
  const supabase = await createClient();
  // A setup abandoned earlier leaves an unverified factor behind; clear it so
  // the new one can be made.
  const { data: listed } = await supabase.auth.mfa.listFactors();
  for (const f of listed?.all ?? []) {
    if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  if ((listed?.totp ?? []).some((f) => f.status === "verified")) return { status: "error", errorKey: "authFlow.mfa.alreadyOn" };
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Green Light ${Date.now().toString(36)}` });
  if (error || !data || data.type !== "totp") {
    log.error("mfa.enroll_failed", { error });
    return { status: "error", errorKey: "authFlow.mfa.unavailable" };
  }
  return { status: "ready", factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** A result that may carry new recovery codes, shown to the person once. */
export type CodesResult = { ok: true; codes: string[] | null } | { ok: false; errorKey: string };
const no = (errorKey: string): CodesResult => ({ ok: false, errorKey });

/** Finishes setup with the first code from the app; the session becomes aal2. */
export async function confirmTwoFactor(_prev: CodesResult | null, formData: FormData): Promise<CodesResult> {
  const profile = await requireProfile();
  const code = readCode(formData);
  const factorId = String(formData.get("factor_id") ?? "");
  if (!code) return no("authFlow.mfa.badCode");
  if (!/^[0-9a-f-]{36}$/i.test(factorId)) return no("authFlow.mfa.unavailable");
  const limit = await consumeRateLimit("mfa_verify", `user:${profile.id}`);
  if (!limit.allowed) return no("authFlow.mfa.tooMany");
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return no("authFlow.mfa.badCode");
  const codes = await replaceRecoveryCodes(profile.id);
  log.info("mfa.enabled", { recoveryCodes: Boolean(codes) });
  revalidatePath("/settings");
  return { ok: true, codes };
}

/** Ten new recovery codes (the old ones stop working); asks for a current code first. */
export async function newRecoveryCodes(_prev: CodesResult | null, formData: FormData): Promise<CodesResult> {
  const profile = await requireProfile();
  const code = readCode(formData);
  if (!code) return no("authFlow.mfa.badCode");
  const limit = await consumeRateLimit("mfa_verify", `user:${profile.id}`);
  if (!limit.allowed) return no("authFlow.mfa.tooMany");
  const supabase = await createClient();
  const { data: listed } = await supabase.auth.mfa.listFactors();
  const factor = (listed?.totp ?? []).find((f) => f.status === "verified");
  if (!factor) return no("authFlow.mfa.unavailable");
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return no("authFlow.mfa.badCode");
  const codes = await replaceRecoveryCodes(profile.id);
  if (!codes) return no("authFlow.mfa.recovery.unavailable");
  log.info("mfa.recovery_codes_renewed", {});
  revalidatePath("/settings");
  return { ok: true, codes };
}

/** Turns it off; a current code is asked for first, so a left-open session cannot. */
export async function disableTwoFactor(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const profile = await requireProfile();
  const code = readCode(formData);
  if (!code) return fail("authFlow.mfa.badCode");
  const limit = await consumeRateLimit("mfa_verify", `user:${profile.id}`);
  if (!limit.allowed) return fail("authFlow.mfa.tooMany");
  const supabase = await createClient();
  const { data: listed } = await supabase.auth.mfa.listFactors();
  const verified = (listed?.totp ?? []).filter((f) => f.status === "verified");
  if (!verified.length) return OK;
  const { error: checkError } = await supabase.auth.mfa.challengeAndVerify({ factorId: verified[0].id, code });
  if (checkError) return fail("authFlow.mfa.badCode");
  for (const f of verified) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
    if (error) {
      log.error("mfa.unenroll_failed", { error });
      return fail("authFlow.mfa.unavailable");
    }
  }
  await clearRecoveryCodes(profile.id);
  log.info("mfa.disabled", {});
  revalidatePath("/settings");
  return OK;
}
