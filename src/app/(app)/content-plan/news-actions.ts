"use server";

import { revalidatePath } from "next/cache";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { consumeGlobalBudget, consumeRateLimit } from "@/lib/rate-limit";
import { globalLimit } from "@/lib/content-plan/limits";
import { acceptSuggestion, createSuggestion, declineSuggestion, type AnswerResult, type CreateResult } from "@/lib/news/suggestions";

/**
 * G's "video from today's news" on the Content Plan (0065, CLAUDE.md §51).
 * Creator only; the actor is always the session's id, never a form field.
 * Writing a script is one model call, so it spends `news_script` and the
 * Content Plan's global daily breaker before the call. Nothing here logs a
 * headline, a prompt or a script.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The model call's own deadline inside a 60 s function. */
const AI_BUDGET_MS = 50_000;

export type NewsCreateResult = CreateResult | { ok: false; reason: "limited" | "paused" };

export async function generateNewsSuggestion(): Promise<NewsCreateResult> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/content-plan");
  const limit = await consumeRateLimit("news_script", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  if (!(await consumeGlobalBudget("content_plan_ai", globalLimit()))) return { ok: false, reason: "paused" };
  return createSuggestion(profile.id, Date.now() + AI_BUDGET_MS);
}

export type NewsAnswerResult = AnswerResult | { ok: false; reason: "limited" | "invalid" };

export async function answerNewsSuggestion(id: string, answer: "accept" | "decline"): Promise<NewsAnswerResult> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/content-plan");
  if (typeof id !== "string" || !UUID.test(id) || (answer !== "accept" && answer !== "decline")) return { ok: false, reason: "invalid" };
  const limit = await consumeRateLimit("news_write", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  const result = answer === "accept" ? await acceptSuggestion(profile.id, id) : await declineSuggestion(profile.id, id);
  if (result.ok) revalidatePath("/content-plan");
  return result;
}
