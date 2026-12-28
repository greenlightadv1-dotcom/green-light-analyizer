import "server-only";

import { log } from "@/lib/log";
import { GROQ_TRANSCRIBE_URL, GROQ_WHISPER_MODEL, groqKey } from "./transcribe-config";

/**
 * Sends up to 90 seconds of a creator's own video sound to Groq's Whisper and
 * returns the text (CLAUDE.md §49). The sound is held in memory for this one
 * request and never stored or logged; neither is the text.
 */

export type TranscribeResult =
  | { ok: true; text: string; seconds: number | null; language: string | null }
  | { ok: false; reason: "unconfigured" | "rate_limited" | "failed" };

export async function transcribe(audio: Blob, language: string | null): Promise<TranscribeResult> {
  const key = groqKey(process.env);
  if (!key) {
    log.warnOnce("voice.transcribe_unconfigured", { missing: "GROQ_API_KEY" });
    return { ok: false, reason: "unconfigured" };
  }
  const form = new FormData();
  form.append("file", audio, "opening.wav");
  form.append("model", GROQ_WHISPER_MODEL);
  form.append("response_format", "verbose_json");
  form.append("temperature", "0");
  if (language) form.append("language", language);
  try {
    const res = await fetch(GROQ_TRANSCRIBE_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(40_000),
    });
    if (res.status === 429) {
      log.warn("voice.transcribe_rate_limited", { status: 429 });
      return { ok: false, reason: "rate_limited" };
    }
    if (!res.ok) {
      log.error("voice.transcribe_failed", { status: res.status });
      return { ok: false, reason: "failed" };
    }
    const body = (await res.json()) as { text?: unknown; duration?: unknown; language?: unknown };
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return { ok: false, reason: "failed" };
    const seconds = typeof body.duration === "number" && body.duration > 0 ? Math.min(body.duration, 120) : null;
    return { ok: true, text, seconds, language: typeof body.language === "string" ? body.language.slice(0, 40) : null };
  } catch (e) {
    log.error("voice.transcribe_failed", { error: e instanceof Error ? e.name : "unknown" });
    return { ok: false, reason: "failed" };
  }
}
