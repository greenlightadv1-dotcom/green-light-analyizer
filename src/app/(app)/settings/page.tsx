import type { Metadata } from "next";
import { SettingsView } from "@/components/views/SettingsView";
import { requireProfile } from "@/lib/auth";
import { remainingRecoveryCodes } from "@/lib/auth/recovery-codes-server";
import { hasVerifiedFactor } from "@/lib/auth/session-guards";
import { createClient } from "@/lib/supabase/server";
import { listConnections } from "@/lib/mcp/oauth-server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ mfa?: string }> }) {
  const { mfa } = await searchParams;
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const twoFactor = hasVerifiedFactor(user?.factors);
  const [recoveryLeft, claudeConnections] = await Promise.all([
    twoFactor ? remainingRecoveryCodes(profile.id) : Promise.resolve(null),
    listConnections(profile.id).catch(() => null),
  ]);
  return (
    <SettingsView
      profile={profile}
      twoFactor={twoFactor}
      recoveryLeft={recoveryLeft}
      recovered={mfa === "recovered" && !twoFactor}
      claudeConnections={claudeConnections}
    />
  );
}
