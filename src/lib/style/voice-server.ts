import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { defaultModelCall, parseChannelProfile } from "@/lib/ai/channel-profile";
import { VOICE_LIMITS, buildVoicePrompt, cleanTranscript, parseVoiceAnswer, pickExamples, readVoice, wordsPerSecond, type CreatorVoice } from "./voice";

/**
 * Storage and learning for the creator's voice (0066, CLAUDE.md §49). Service
 * role, always scoped by the session's own profile id. Every function
 * tolerates 0066 being absent. Nothing here logs a transcript or a voice.
 */

export type VoiceSampleRow = { id: string; label: string; preview: string; seconds: number | null; created_at: string };
export type SavedVoice = { voice: CreatorVoice; source: "learnt" | "edited"; updatedAt: string };

function missingTable(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /creator_voice_/.test(error.message ?? ""));
}

export async function voiceAvailable(): Promise<boolean> {
  const { error } = await createAdminClient().from("creator_voice_profiles").select("user_id").limit(1);
  return !missingTable(error);
}

export async function listSamples(userId: string): Promise<VoiceSampleRow[]> {
  const { data, error } = await createAdminClient()
    .from("creator_voice_samples")
    .select("id, label, transcript, seconds, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(VOICE_LIMITS.samplesMax);
  if (error) {
    if (!missingTable(error)) log.error("voice.samples_load_failed", { code: error.code });
    return [];
  }
  return (data ?? []).map((r) => ({ id: r.id, label: r.label, preview: r.transcript.slice(0, 160), seconds: r.seconds === null ? null : Number(r.seconds), created_at: r.created_at }));
}

export async function addSample(
  userId: string,
  input: { label: string; text: string; seconds: number | null; language: string | null },
): Promise<{ ok: true; sample: VoiceSampleRow } | { ok: false; reason: "not_ready" | "too_many" | "empty" | "failed" }> {
  const transcript = cleanTranscript(input.text);
  if (transcript.length < 10) return { ok: false, reason: "empty" };
  const { data, error } = await createAdminClient()
    .from("creator_voice_samples")
    .insert({
      user_id: userId,
      label: input.label.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 120),
      transcript,
      seconds: input.seconds,
      language: input.language,
      consented_at: new Date().toISOString(),
    })
    .select("id, label, transcript, seconds, created_at")
    .single();
  if (error || !data) {
    if (missingTable(error)) return { ok: false, reason: "not_ready" };
    if (error?.message?.includes("creator_voice:too_many")) return { ok: false, reason: "too_many" };
    log.error("voice.sample_save_failed", { code: error?.code });
    return { ok: false, reason: "failed" };
  }
  return { ok: true, sample: { id: data.id, label: data.label, preview: data.transcript.slice(0, 160), seconds: data.seconds === null ? null : Number(data.seconds), created_at: data.created_at } };
}

export async function deleteSample(userId: string, id: string): Promise<boolean> {
  const { error } = await createAdminClient().from("creator_voice_samples").delete().eq("id", id).eq("user_id", userId);
  if (error && !missingTable(error)) {
    log.error("voice.sample_delete_failed", { code: error.code });
    return false;
  }
  return true;
}

export async function loadVoice(userId: string): Promise<SavedVoice | null> {
  const { data, error } = await createAdminClient().from("creator_voice_profiles").select("voice, source, updated_at").eq("user_id", userId).maybeSingle();
  if (error) {
    if (!missingTable(error)) log.error("voice.load_failed", { code: error.code });
    return null;
  }
  if (!data) return null;
  return { voice: readVoice(data.voice), source: data.source, updatedAt: data.updated_at };
}

export async function saveVoice(userId: string, voice: CreatorVoice, source: "learnt" | "edited"): Promise<{ ok: true } | { ok: false; reason: "not_ready" | "failed" }> {
  const { error } = await createAdminClient()
    .from("creator_voice_profiles")
    .upsert({ user_id: userId, voice, source, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (!error) return { ok: true };
  if (missingTable(error)) return { ok: false, reason: "not_ready" };
  log.error("voice.save_failed", { code: error.code });
  return { ok: false, reason: "failed" };
}

/** Deletes the learnt voice and every sample. */
export async function deleteVoice(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const [a, b] = await Promise.all([
    admin.from("creator_voice_profiles").delete().eq("user_id", userId),
    admin.from("creator_voice_samples").delete().eq("user_id", userId),
  ]);
  const error = a.error ?? b.error;
  if (error && !missingTable(error)) {
    log.error("voice.delete_failed", { code: error.code });
    return false;
  }
  return true;
}

export type LearnResult = { ok: true; voice: CreatorVoice } | { ok: false; reason: "not_ready" | "too_few" | "ai_unavailable" | "failed" };

/** One model call over the samples; examples and pace are measured in code, not by the model. */
export async function learnVoice(userId: string, deadlineAt: number): Promise<LearnResult> {
  const admin = createAdminClient();
  const [{ data: rows, error }, { data: kit }] = await Promise.all([
    admin.from("creator_voice_samples").select("transcript, seconds").eq("user_id", userId).order("created_at").limit(VOICE_LIMITS.samplesMax),
    admin.from("media_kits").select("channel_profile").eq("creator_id", userId).eq("platform", "youtube").maybeSingle(),
  ]);
  if (error) return { ok: false, reason: missingTable(error) ? "not_ready" : "failed" };
  const samples = (rows ?? []).map((r) => ({ text: r.transcript, seconds: r.seconds === null ? null : Number(r.seconds) }));
  if (samples.length < VOICE_LIMITS.samplesMin) return { ok: false, reason: "too_few" };
  const channel = parseChannelProfile(kit?.channel_profile);
  let described: Omit<CreatorVoice, "words_per_second" | "examples">;
  try {
    ({ value: described } = await defaultModelCall(
      { prompt: buildVoicePrompt(samples, channel?.dialect ?? channel?.language ?? null), temperature: 0.2, maxTokens: 2500, deadlineAt },
      parseVoiceAnswer,
    ));
  } catch {
    return { ok: false, reason: "ai_unavailable" };
  }
  const voice = readVoice({ ...described, words_per_second: wordsPerSecond(samples), examples: pickExamples(samples) });
  const saved = await saveVoice(userId, voice, "learnt");
  return saved.ok ? { ok: true, voice } : { ok: false, reason: saved.reason };
}
