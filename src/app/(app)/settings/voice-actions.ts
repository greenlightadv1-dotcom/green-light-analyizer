"use server";

import { revalidatePath } from "next/cache";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { consumeGlobalBudget, consumeRateLimit } from "@/lib/rate-limit";
import { globalLimit } from "@/lib/content-plan/limits";
import { readVoice, type CreatorVoice } from "@/lib/style/voice";
import { deleteSample, deleteVoice, learnVoice, saveVoice } from "@/lib/style/voice-server";

/**
 * Settings → Your voice in videos (0066, CLAUDE.md §52). Creator only; always
 * the session's own id. Learning is one model call, so it spends `voice_learn`
 * and the Content Plan's global breaker first.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type VoiceActionResult = { ok: true; voice?: CreatorVoice } | { ok: false; reason: "limited" | "paused" | "not_ready" | "too_few" | "ai_unavailable" | "failed" | "invalid" };

export async function learnMyVoice(): Promise<VoiceActionResult> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/my-style");
  const limit = await consumeRateLimit("voice_learn", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  if (!(await consumeGlobalBudget("content_plan_ai", globalLimit()))) return { ok: false, reason: "paused" };
  const r = await learnVoice(profile.id, Date.now() + 45_000);
  if (r.ok) revalidatePath("/my-style");
  return r;
}

export async function saveMyVoice(input: unknown): Promise<VoiceActionResult> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/my-style");
  const limit = await consumeRateLimit("style_write", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  const voice = readVoice(input);
  const saved = await saveVoice(profile.id, voice, "edited");
  if (!saved.ok) return { ok: false, reason: saved.reason };
  revalidatePath("/my-style");
  return { ok: true, voice };
}

export async function deleteMyVoiceSample(id: string): Promise<VoiceActionResult> {
  const profile = await requireRole("creator");
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, reason: "invalid" };
  const limit = await consumeRateLimit("style_write", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  return (await deleteSample(profile.id, id)) ? { ok: true } : { ok: false, reason: "failed" };
}

export async function deleteMyVoice(): Promise<VoiceActionResult> {
  const profile = await requireRole("creator");
  const limit = await consumeRateLimit("style_write", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  const ok = await deleteVoice(profile.id);
  if (ok) revalidatePath("/my-style");
  return ok ? { ok: true } : { ok: false, reason: "failed" };
}
