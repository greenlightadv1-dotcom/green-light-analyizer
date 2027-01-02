import { NextResponse } from "next/server";
import { loadApiSession } from "@/lib/api-session";
import { isCreatorLocked } from "@/lib/subscription";
import { consumeGlobalBudget, consumeRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseChannelProfile } from "@/lib/ai/channel-profile";
import { transcribe } from "@/lib/style/transcribe";
import { whisperLanguage } from "@/lib/style/transcribe-config";
import { addSample } from "@/lib/style/voice-server";
import { VOICE_LIMITS } from "@/lib/style/voice";

/**
 * One voice sample (0066, CLAUDE.md §52): the browser sends the first 90
 * seconds of the creator's own video as a small WAV (it never uploads the
 * video), with the consent box ticked. The sound goes to Groq's Whisper for
 * this request only and is never stored; the text is masked and saved.
 * Creators only; the session's own id; nothing here logs sound or text.
 */
export const maxDuration = 60;

/** 90 s of 16 kHz mono 16-bit WAV is about 2.9 MB; Vercel's body limit is 4.5 MB. */
const MAX_BYTES = 4_000_000;
/** Groq's free tier allows 100 transcriptions a day; leave a margin. */
const GLOBAL_DAILY = Number(process.env.VOICE_TRANSCRIBE_DAILY_LIMIT) || 90;

export async function POST(request: Request) {
  const session = await loadApiSession();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { profile } = session;
  if (profile.role !== "creator") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  // My style is one of the paid daily tools (lib/billing/free-tier.ts).
  if (isCreatorLocked(profile)) return NextResponse.json({ error: "subscription_inactive" }, { status: 403 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("audio");
  if (form?.get("consent") !== "yes") return NextResponse.json({ error: "no_consent" }, { status: 400 });
  if (!(file instanceof File) || file.size < 1000) return NextResponse.json({ error: "no_audio" }, { status: 400 });
  if (file.size > MAX_BYTES || !/^audio\/(wav|x-wav|wave)$/.test(file.type)) return NextResponse.json({ error: "bad_audio" }, { status: 400 });
  const label = typeof form?.get("label") === "string" ? String(form.get("label")) : "";

  const limit = await consumeRateLimit("voice_transcribe", profile.id);
  if (!limit.allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  if (!(await consumeGlobalBudget("voice_transcribe", GLOBAL_DAILY))) return NextResponse.json({ error: "paused" }, { status: 503 });

  const { data: kit } = await createAdminClient().from("media_kits").select("channel_profile").eq("creator_id", profile.id).eq("platform", "youtube").maybeSingle();
  const channel = parseChannelProfile(kit?.channel_profile);
  const heard = await transcribe(file, whisperLanguage(channel?.language));
  if (!heard.ok) {
    const status = heard.reason === "unconfigured" ? 503 : heard.reason === "rate_limited" ? 429 : 502;
    return NextResponse.json({ error: heard.reason }, { status });
  }

  const saved = await addSample(profile.id, { label, text: heard.text, seconds: heard.seconds ? Math.min(heard.seconds, VOICE_LIMITS.seconds + 5) : null, language: heard.language });
  if (!saved.ok) return NextResponse.json({ error: saved.reason }, { status: saved.reason === "too_many" ? 409 : saved.reason === "empty" ? 422 : 500 });
  return NextResponse.json({ sample: saved.sample });
}
