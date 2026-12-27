import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { parseStoredStyle, type CreatorStyle } from "./profile";

/**
 * Reads and writes the creator style profile (0064, CLAUDE.md §47). Service
 * role, always scoped by a user id that came from the session or a verified
 * connector token, never from input. Every function tolerates 0064 being
 * absent: reads return null, writes report "not ready".
 */

const TABLE = "creator_style_profiles";
/** Versions kept per creator: the current one and four before it. */
export const STYLE_VERSIONS_KEPT = 5;

export type SavedStyle = { style: CreatorStyle; source: "claude" | "manual"; savedAt: string };

function missingTable(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /creator_style_profiles/.test(error.message ?? ""));
}

/** The creator's current style, or null (none saved, or 0064 not applied). */
export async function loadStyle(userId: string): Promise<SavedStyle | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from(TABLE)
    .select("style, source, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    if (!missingTable(error)) log.error("style.load_failed", { error });
    return null;
  }
  if (!data) return null;
  const style = parseStoredStyle(data.style);
  return style ? { style, source: data.source as "claude" | "manual", savedAt: data.created_at as string } : null;
}

/** Whether the feature is switched on (0064 applied), for the Settings card. */
export async function styleAvailable(): Promise<boolean> {
  const admin = createAdminClient();
  const { error } = await admin.from(TABLE).select("id").limit(1);
  return !missingTable(error);
}

export type SaveResult = { ok: true } | { ok: false; reason: "not_ready" | "failed" };

/** Saves a new current version and trims history to STYLE_VERSIONS_KEPT. */
export async function saveStyle(userId: string, style: CreatorStyle, source: "claude" | "manual"): Promise<SaveResult> {
  const admin = createAdminClient();
  const { error } = await admin.from(TABLE).insert({ user_id: userId, source, style });
  if (error) {
    if (missingTable(error)) return { ok: false, reason: "not_ready" };
    log.error("style.save_failed", { error });
    return { ok: false, reason: "failed" };
  }
  const { data: old } = await admin
    .from(TABLE)
    .select("id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .range(STYLE_VERSIONS_KEPT, STYLE_VERSIONS_KEPT + 50);
  const ids = (old ?? []).map((r) => r.id as number);
  if (ids.length) await admin.from(TABLE).delete().eq("user_id", userId).in("id", ids);
  return { ok: true };
}

/** Deletes every saved version. */
export async function deleteStyle(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { error } = await admin.from(TABLE).delete().eq("user_id", userId);
  if (error && !missingTable(error)) {
    log.error("style.delete_failed", { error });
    return false;
  }
  return true;
}
