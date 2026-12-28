import type { Metadata } from "next";
import { SettingsView } from "@/components/views/SettingsView";
import { requireProfile } from "@/lib/auth";
import { remainingRecoveryCodes } from "@/lib/auth/recovery-codes-server";
import { hasVerifiedFactor } from "@/lib/auth/session-guards";
import { createClient } from "@/lib/supabase/server";
import { listConnections } from "@/lib/mcp/oauth-server";
import { loadStyle, styleAvailable, type SavedStyle } from "@/lib/style/server";
import { listSamples, loadVoice, voiceAvailable, type SavedVoice, type VoiceSampleRow } from "@/lib/style/voice-server";
import { interestsFor, newsTablesReady, type Interests } from "@/lib/news/interests";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ mfa?: string }> }) {
  const { mfa } = await searchParams;
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const twoFactor = hasVerifiedFactor(user?.factors);
  const [recoveryLeft, claudeConnections, style, voice, newsInterests] = await Promise.all([
    twoFactor ? remainingRecoveryCodes(profile.id) : Promise.resolve(null),
    listConnections(profile.id).catch(() => null),
    profile.role === "creator" ? creatorStyle(profile.id) : Promise.resolve(undefined),
    profile.role === "creator" ? creatorVoice(profile.id) : Promise.resolve(undefined),
    profile.role === "creator" ? creatorNews(profile.id) : Promise.resolve(undefined),
  ]);
  return (
    <SettingsView
      profile={profile}
      twoFactor={twoFactor}
      recoveryLeft={recoveryLeft}
      recovered={mfa === "recovered" && !twoFactor}
      claudeConnections={claudeConnections}
      style={style}
      voice={voice}
      newsInterests={newsInterests}
    />
  );
}

/** The creator's saved style (§47): undefined when 0064 is not applied, null when none is saved. */
async function creatorStyle(profileId: string): Promise<SavedStyle | null | undefined> {
  if (!(await styleAvailable())) return undefined;
  return loadStyle(profileId);
}

/** The creator's voice from their videos (§52): undefined when 0066 is not applied. */
async function creatorVoice(profileId: string): Promise<{ voice: SavedVoice | null; samples: VoiceSampleRow[] } | undefined> {
  if (!(await voiceAvailable())) return undefined;
  const [voice, samples] = await Promise.all([loadVoice(profileId), listSamples(profileId)]);
  return { voice, samples };
}

/** The creator's news niches (§51): undefined when 0065 is not applied. */
async function creatorNews(profileId: string): Promise<Interests | undefined> {
  if (!(await newsTablesReady())) return undefined;
  return interestsFor(profileId);
}
