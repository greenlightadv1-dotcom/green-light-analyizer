/**
 * Which key transcribes a creator's video openings (CLAUDE.md §49): Groq's
 * Whisper, the owner's choice (2026-12-28). GROQ_API_KEY, or, when the one AI
 * call already points at Groq (AI_ENDPOINT on api.groq.com, §9), the same key
 * it uses. Pure; chat.ts's single text provider is unchanged.
 */

export const GROQ_TRANSCRIBE_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
export const GROQ_WHISPER_MODEL = "whisper-large-v3-turbo";

const clean = (v: string | undefined) => (v ?? "").replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD\s"']/g, "");

export function groqKey(env: Record<string, string | undefined>): string | null {
  const own = clean(env.GROQ_API_KEY);
  if (own && /^[\x21-\x7E]+$/.test(own)) return own;
  let viaEndpoint = false;
  try {
    viaEndpoint = new URL(clean(env.AI_ENDPOINT)).hostname === "api.groq.com";
  } catch {
    viaEndpoint = false;
  }
  const shared = clean(env.NVIDIA_API_KEY);
  return viaEndpoint && shared && /^[\x21-\x7E]+$/.test(shared) ? shared : null;
}

/** Whisper's language hint (ISO-639-1) from a channel language like "Arabic"; null lets it detect. */
export function whisperLanguage(language: string | null | undefined): string | null {
  const l = (language ?? "").toLowerCase();
  if (/arab|عرب/.test(l)) return "ar";
  if (/english/.test(l)) return "en";
  if (/french/.test(l)) return "fr";
  if (/spanish/.test(l)) return "es";
  if (/german/.test(l)) return "de";
  return null;
}
