"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth/federated-core";
import { clearRecoveryCodes, removeAllAuthenticators, spendRecoveryCode, unspendRecoveryCode } from "@/lib/auth/recovery-codes-server";
import { log } from "@/lib/log";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/ui/action-result";

/**
 * The sign-in's second step: the 6-digit code from the authenticator app
 * raises this session to aal2, which the proxy requires for an account with
 * two-factor on. Supabase checks the code; attempts are limited per account.
 */
export async function verifySignInCode(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const code = String(formData.get("code") ?? "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return fail("authFlow.mfa.badCode");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const limit = await consumeRateLimit("mfa_verify", `user:${user.id}`);
  if (!limit.allowed) return fail("authFlow.mfa.tooMany");
  const { data: listed } = await supabase.auth.mfa.listFactors();
  const factor = (listed?.totp ?? []).find((f) => f.status === "verified");
  if (!factor) redirect("/dashboard");
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return fail("authFlow.mfa.badCode");
  redirect(safeNext(formData.get("next")));
}

/**
 * Lost phone (2026-12-22): one recovery code, made when two-factor was turned
 * on, removes the account's authenticator so this session is let in. The code
 * is spent in the same write that checks it; if removing the authenticator
 * fails, the code is put back. Same per-account limit as the 6-digit code.
 */
export async function redeemRecoveryCode(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const limit = await consumeRateLimit("mfa_verify", `user:${user.id}`);
  if (!limit.allowed) return fail("authFlow.mfa.tooMany");
  const spent = await spendRecoveryCode(user.id, formData.get("recovery_code"));
  if (!spent.ok) return fail(spent.reason === "wrong" ? "authFlow.mfa.recovery.wrong" : "authFlow.mfa.recovery.unavailable");
  if (!(await removeAllAuthenticators(user.id))) {
    await unspendRecoveryCode(spent.id);
    return fail("authFlow.mfa.recovery.unavailable");
  }
  await clearRecoveryCodes(user.id);
  log.warn("mfa.recovered_with_code", {});
  redirect("/settings?mfa=recovered");
}
