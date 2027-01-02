"use server";

import { revalidatePath } from "next/cache";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rate-limit";
import { cleanInterests } from "@/lib/news/topics";
import { interestsFor, resetInterests, saveInterests, type Interests } from "@/lib/news/interests";

/**
 * Settings → News for your niche (0065, CLAUDE.md §51): the creator chooses
 * which niches and games they get news for, or goes back to automatic
 * detection. Creator only; always the session's own id.
 */

export type NewsInterestsResult = { ok: true; interests: Interests } | { ok: false; reason: "limited" | "not_ready" | "failed" };

export async function saveNewsInterests(terms: unknown): Promise<NewsInterestsResult> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/my-style");
  const limit = await consumeRateLimit("news_write", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  const saved = await saveInterests(profile.id, cleanInterests(terms));
  if (!saved.ok) return { ok: false, reason: saved.reason };
  revalidatePath("/my-style");
  return { ok: true, interests: await interestsFor(profile.id) };
}

export async function resetNewsInterests(): Promise<NewsInterestsResult> {
  const profile = await requireRole("creator");
  const limit = await consumeRateLimit("news_write", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  if (!(await resetInterests(profile.id))) return { ok: false, reason: "failed" };
  revalidatePath("/my-style");
  return { ok: true, interests: await interestsFor(profile.id) };
}
