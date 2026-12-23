import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { T } from "@/components/ui/T";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { needsConsent } from "@/lib/terms-consent";
import { AcceptTermsForm } from "./AcceptTermsForm";

export const metadata: Metadata = { title: "Terms and privacy", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * Asked once of every existing account (2026-12-23), and again only when a
 * consent version in lib/terms-consent.ts is raised. requireAnyStatusProfile
 * sends an account here; this page reads the profile itself (not through that
 * guard, which would loop) and lets an account that already agreed through.
 */
export default async function AcceptTermsPage() {
  if (!isSupabaseConfigured()) redirect("/login");
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (!profile) redirect("/login");
  if (!needsConsent(profile)) redirect("/dashboard");

  return (
    <GlassPanel className="p-7 sm:p-8">
      <h1 className="text-2xl font-bold text-fg sm:text-3xl"><T k="consent.gate.title" /></h1>
      <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
        <T k="consent.gate.body" />
      </p>
      <AcceptTermsForm />
    </GlassPanel>
  );
}
