import type { Metadata } from "next";
import { SettingsView } from "@/components/views/SettingsView";
import { requireProfile } from "@/lib/auth";
import { hasVerifiedFactor } from "@/lib/auth/session-guards";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return <SettingsView profile={profile} twoFactor={hasVerifiedFactor(user?.factors)} />;
}
