"use server";

import { revalidatePath } from "next/cache";
import { requireProfile, requireToolUnlocked } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rate-limit";
import { readStyle, type CreatorStyle, type StyleDrop } from "@/lib/style/profile";
import { deleteStyle, saveStyle } from "@/lib/style/server";

/**
 * Settings → My content style (§47): the creator saves or deletes their own
 * style profile. Always the session's own profile id; creators only. The same
 * check as the connector's save_my_style drops anything personal, and the
 * result names the fields it touched so the card can say so.
 */
export type SaveStyleResult =
  | { ok: true; style: CreatorStyle; dropped: StyleDrop["field"][] }
  | { ok: false; reason: "empty" | "limited" | "not_ready" | "failed" };

export async function saveMyStyle(input: unknown): Promise<SaveStyleResult> {
  const profile = await requireProfile();
  requireToolUnlocked(profile, "/my-style");
  if (profile.role !== "creator") return { ok: false, reason: "failed" };
  const read = readStyle(input);
  if (!read.ok) return { ok: false, reason: "empty" };
  const limit = await consumeRateLimit("style_write", profile.id);
  if (!limit.allowed) return { ok: false, reason: "limited" };
  const saved = await saveStyle(profile.id, read.style, "manual");
  if (!saved.ok) return { ok: false, reason: saved.reason };
  revalidatePath("/my-style");
  return { ok: true, style: read.style, dropped: [...new Set(read.dropped.filter((d) => d.reason === "personal").map((d) => d.field))] };
}

export async function deleteMyStyle(): Promise<{ ok: boolean }> {
  const profile = await requireProfile();
  if (profile.role !== "creator") return { ok: false };
  const ok = await deleteStyle(profile.id);
  if (ok) revalidatePath("/my-style");
  return { ok };
}
