"use server";

import { revalidatePath } from "next/cache";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { tryLesson, type TryResult } from "@/lib/g-room/server";

/** G room (§54): "جربها في الخطة" adds this week's lesson to the Content Plan. */
export async function tryLessonInPlan(lessonId: string): Promise<TryResult | { ok: false; reason: "limited" }> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/g-room");
  if (typeof lessonId !== "string" || !/^[0-9a-f-]{36}$/i.test(lessonId)) return { ok: false, reason: "not_found" };
  const limit = await consumeRateLimit("g_room_write", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  const result = await tryLesson(profile.id, lessonId, (await getRequestLocale()) === "ar");
  if (result.ok) {
    revalidatePath("/g-room");
    revalidatePath("/content-plan");
  }
  return result;
}
