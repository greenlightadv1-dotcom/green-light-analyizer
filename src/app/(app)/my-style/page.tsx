import type { Metadata } from "next";
import { MyStyleView } from "@/components/views/MyStyleView";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { loadStyle, styleAvailable, type SavedStyle } from "@/lib/style/server";
import { listSamples, loadVoice, voiceAvailable, type SavedVoice, type VoiceSampleRow } from "@/lib/style/voice-server";
import { interestsFor, newsTablesReady, type Interests } from "@/lib/news/interests";

export const metadata: Metadata = { title: "My style" };

/** My style (Content creation section): content style, voice from videos, news niches. Creators only. */
export default async function MyStylePage() {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/my-style");
  const [style, voice, newsInterests] = await Promise.all([creatorStyle(profile.id), creatorVoice(profile.id), creatorNews(profile.id)]);
  return <MyStyleView style={style} voice={voice} newsInterests={newsInterests} />;
}

/** §47: undefined when 0064 is not applied, null when none is saved. */
async function creatorStyle(profileId: string): Promise<SavedStyle | null | undefined> {
  if (!(await styleAvailable())) return undefined;
  return loadStyle(profileId);
}

/** §52: undefined when 0066 is not applied. */
async function creatorVoice(profileId: string): Promise<{ voice: SavedVoice | null; samples: VoiceSampleRow[] } | undefined> {
  if (!(await voiceAvailable())) return undefined;
  const [voice, samples] = await Promise.all([loadVoice(profileId), listSamples(profileId)]);
  return { voice, samples };
}

/** §51: undefined when 0065 is not applied. */
async function creatorNews(profileId: string): Promise<Interests | undefined> {
  if (!(await newsTablesReady())) return undefined;
  return interestsFor(profileId);
}
