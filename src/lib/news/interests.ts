import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { parseChannelProfile } from "@/lib/ai/channel-profile";
import { cleanInterests, detectInterests } from "./topics";

/**
 * Which niches a creator gets news for (0065, CLAUDE.md §48): their own choice
 * from Settings, or, with none saved, what their profile and YouTube channel
 * profile say. Service role, always scoped by an id from the session (or, for
 * the cron, from the database itself). Tolerates 0065 being absent.
 */

export type Interests = { terms: string[]; chosen: boolean };

function missingTable(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || error.code === "42703" || /creator_news_/.test(error.message ?? ""));
}

/** Whether 0065 is applied. */
export async function newsTablesReady(): Promise<boolean> {
  const { error } = await createAdminClient().from("creator_news_interests").select("user_id").limit(1);
  return !missingTable(error);
}

export async function interestsFor(userId: string): Promise<Interests> {
  const admin = createAdminClient();
  const [{ data: saved, error }, { data: profile }, { data: kit }] = await Promise.all([
    admin.from("creator_news_interests").select("terms").eq("user_id", userId).maybeSingle(),
    admin.from("profiles").select("creator_categories, creator_games").eq("id", userId).maybeSingle(),
    admin.from("media_kits").select("channel_profile").eq("creator_id", userId).eq("platform", "youtube").maybeSingle(),
  ]);
  if (error && !missingTable(error)) log.error("news.interests_load_failed", { code: error.code });
  if (saved) return { terms: cleanInterests(saved.terms), chosen: true };
  return { terms: detectInterests(profile ?? {}, parseChannelProfile(kit?.channel_profile)), chosen: false };
}

/** Every active creator's niches, for the daily refresh: id → terms. */
export async function allCreatorInterests(): Promise<Map<string, string[]>> {
  const admin = createAdminClient();
  const { data: creators } = await admin
    .from("profiles")
    .select("id, creator_categories, creator_games, account_status")
    .eq("role", "creator")
    .limit(2000);
  const active = (creators ?? []).filter((c) => (c.account_status ?? "active") === "active");
  const ids = active.map((c) => c.id as string);
  if (!ids.length) return new Map();
  const [{ data: saved }, { data: kits }] = await Promise.all([
    admin.from("creator_news_interests").select("user_id, terms").in("user_id", ids),
    admin.from("media_kits").select("creator_id, channel_profile").eq("platform", "youtube").in("creator_id", ids),
  ]);
  const savedBy = new Map((saved ?? []).map((r) => [r.user_id as string, cleanInterests(r.terms)]));
  const kitBy = new Map((kits ?? []).map((k) => [k.creator_id as string, k.channel_profile]));
  const out = new Map<string, string[]>();
  for (const c of active) {
    const terms = savedBy.get(c.id) ?? detectInterests(c, parseChannelProfile(kitBy.get(c.id)));
    if (terms.length) out.set(c.id, terms);
  }
  return out;
}

export async function saveInterests(userId: string, terms: string[]): Promise<{ ok: true } | { ok: false; reason: "not_ready" | "failed" }> {
  const { error } = await createAdminClient()
    .from("creator_news_interests")
    .upsert({ user_id: userId, terms: cleanInterests(terms), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (!error) return { ok: true };
  if (missingTable(error)) return { ok: false, reason: "not_ready" };
  log.error("news.interests_save_failed", { code: error.code });
  return { ok: false, reason: "failed" };
}

/** Back to automatic detection. */
export async function resetInterests(userId: string): Promise<boolean> {
  const { error } = await createAdminClient().from("creator_news_interests").delete().eq("user_id", userId);
  if (error && !missingTable(error)) {
    log.error("news.interests_reset_failed", { code: error.code });
    return false;
  }
  return true;
}
