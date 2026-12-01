/**
 * One short-form content idea for a creator's daily suggestion push (§25
 * follow-up). Uses the live AI engine when it answers, and falls back to a
 * deterministic prompt when it cannot — so the daily nudge still goes out on a
 * zero-cost MVP where the engine is often unreachable, the same contract the
 * reply templates and rule-based pricing follow.
 */

const FALLBACKS_EN = [
  "Film a 30-second 'a day in my life' clip and end it with one honest lesson.",
  "Answer the question your audience asks you most, in under 60 seconds.",
  "Record a quick before/after of something you improved this week.",
  "Share one mistake you made early on and what you'd do differently.",
  "React to a trend in your niche and add your own unexpected take.",
];
const FALLBACKS_AR = [
  "صوّر كليب 30 ثانية عن يوم في حياتك واقفله بدرس واحد صريح.",
  "جاوب على السؤال اللي جمهورك بيسألهولك كتير، في أقل من دقيقة.",
  "سجّل مقارنة سريعة قبل وبعد لحاجة طوّرتها الأسبوع ده.",
  "احكِ عن غلطة عملتها في البداية وإيه اللي كنت هتعمله غير كده.",
  "اعمل ردة فعل على ترند في مجالك وضيف وجهة نظرك المختلفة.",
];

function isArabic(language: string | null | undefined): boolean {
  const v = (language ?? "").toLowerCase();
  return v.startsWith("ar") || /[؀-ۿ]/.test(v);
}

/** Deterministic, rotates by day so a creator doesn't see the same line twice running. */
export function fallbackContentIdea(language: string | null | undefined, day = new Date()): string {
  const pool = isArabic(language) ? FALLBACKS_AR : FALLBACKS_EN;
  const index = Math.floor(day.getTime() / 86_400_000) % pool.length;
  return pool[index];
}

function buildPrompt(category: string | null, language: string | null): string {
  const niche = category && category.trim() ? category.trim() : "social media";
  const lang = isArabic(language) ? "Egyptian Arabic" : "English";
  return [
    `You are a content coach for a ${niche} creator.`,
    "Suggest ONE specific, actionable short-form video idea they could film today.",
    "Keep it under 30 words, concrete, and free of any preamble or hashtags.",
    `Write the idea in ${lang}.`,
    'Respond as JSON: {"idea": "..."}',
  ].join(" ");
}

export async function generateContentIdea(
  category: string | null,
  language: string | null,
  deadlineAt?: number,
): Promise<string> {
  try {
    // Imported lazily so the pure fallback above stays unit-testable without
    // loading the whole AI stack (chat → nvidia-config → …).
    const { chatJson } = await import("./chat");
    const { value } = await chatJson(
      { prompt: buildPrompt(category, language), temperature: 0.9, maxTokens: 200, deadlineAt },
      (parsed) => {
        const p = (parsed ?? {}) as { idea?: unknown };
        if (typeof p.idea !== "string" || !p.idea.trim()) throw new Error("no idea in response");
        return { idea: p.idea.trim().slice(0, 240) };
      },
    );
    return value.idea;
  } catch {
    return fallbackContentIdea(language);
  }
}
