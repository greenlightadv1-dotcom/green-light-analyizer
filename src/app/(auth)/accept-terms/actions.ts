"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { bothConsentsTicked } from "@/lib/terms-consent";
import { recordTermsAcceptance } from "@/lib/terms-consent-server";

export type AcceptTermsState = { error: "required" | "failed" | null };

/**
 * The one-time "agree to continue" page (2026-12-23). Records the acceptance
 * for the signed-in account only, then sends it on; requireProfile routes a
 * pending, locked or forced-change account onward from the dashboard.
 */
export async function acceptTerms(_prev: AcceptTermsState, fd: FormData): Promise<AcceptTermsState> {
  if (!bothConsentsTicked(fd)) return { error: "required" };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  if (!(await recordTermsAcceptance(data.user.id, "prompt"))) return { error: "failed" };
  redirect("/dashboard");
}
