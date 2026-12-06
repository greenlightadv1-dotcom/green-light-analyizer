"use server";

import { verifyTurnstile } from "@/lib/turnstile";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SET_PASSWORD_PATH } from "@/lib/supabase/session";
import { serverText } from "@/lib/i18n/request-locale";

export type LoginState = { error: string | null };

/**
 * Sign in with the credentials an admin issued (§4.1 — accounts are created by
 * an admin; there is no public registration anywhere in this product).
 */
export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");

  if (!email || !password) {
    return { error: await serverText("Enter your email and password.", "أدخل بريدك الإلكتروني وكلمة المرور.") };
  }

  // Bot gate before any credential check; skipped when Turnstile is not configured.
  if (!(await verifyTurnstile(formData))) {
    return { error: await serverText("Please complete the security check and try again.", "أكمل التحقق الأمني ثم حاول مرة أخرى.") };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    // Deliberately non-specific: do not confirm whether an account exists.
    return { error: await serverText("Those credentials don't match an active account.", "هذه البيانات لا تطابق أي حساب نشط.") };
  }

  if (data.user?.app_metadata?.must_change_password === true) {
    redirect(SET_PASSWORD_PATH);
  }

  // Same-origin path only: "//host" and "/\\host" start with "/" but leave the site.
  redirect(/^\/(?![/\\])/.test(next) ? next : "/dashboard");
}
