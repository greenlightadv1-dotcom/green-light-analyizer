"use client";

import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { StyleProfileCard } from "@/components/settings/StyleProfileCard";
import { VoiceCard } from "@/components/settings/VoiceCard";
import { NewsInterestsCard } from "@/components/settings/NewsInterestsCard";
import { useTranslation } from "@/components/LocaleProvider";
import type { SavedStyle } from "@/lib/style/server";
import type { SavedVoice, VoiceSampleRow } from "@/lib/style/voice-server";
import type { Interests } from "@/lib/news/interests";

/**
 * My style (Content creation section, owner-requested 2026-12-28): the three
 * things G learns the creator's content from, moved here from Settings so
 * every content tool sits under one heading. Each card keeps its own
 * "feature not switched on" state when its table is absent.
 */
const COPY = {
  ar: { title: "أسلوبي", description: "هنا بتعلّم G إزاي بتعمل محتوى وبتتكلم إزاي، ومجالك في الأخبار. خطة المحتوى والفكرة اليومية وفيديو الأخبار بيمشوا على كده." },
  en: { title: "My style", description: "Teach G how you make content and how you talk, and pick your news niches. Your Content Plan, daily idea and news video follow this." },
};

export function MyStyleView({
  style,
  voice,
  newsInterests,
  demo = false,
}: {
  /** §47: undefined when 0064 is absent, null when none saved. */
  style?: SavedStyle | null;
  /** §52: undefined when 0066 is absent or on /preview. */
  voice?: { voice: SavedVoice | null; samples: VoiceSampleRow[] };
  /** §51: undefined when 0065 is absent or on /preview. */
  newsInterests?: Interests;
  demo?: boolean;
}) {
  const { locale } = useTranslation();
  const c = locale === "ar" ? COPY.ar : COPY.en;
  return (
    <>
      <SectionHeader title={c.title} description={c.description} />
      <div className="grid gap-4">
        <StyleProfileCard saved={demo ? null : style} demo={demo} />
        {!demo ? <VoiceCard initial={voice} /> : null}
        {!demo ? <NewsInterestsCard initial={newsInterests} /> : null}
      </div>
    </>
  );
}
