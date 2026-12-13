"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth/federated-core";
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
