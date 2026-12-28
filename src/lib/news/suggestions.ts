import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { loadPlanContext } from "@/lib/content-plan/context";
import { PLAN_LIMITS } from "@/lib/content-plan/rules";
import { headlinesFor } from "./queries";
import { interestsFor } from "./interests";
import { NEWS_SCRIPT_CANDIDATES, nearestFreeDay, writeNewsScript } from "./script";

/**
 * G's daily "video from today's news" (0065, CLAUDE.md §51). Service role,
 * every query scoped by the session's own profile id, which the caller takes
 * from requireRole and never from input. Tolerates 0065 being absent.
 */

export type NewsSuggestion = {
  id: string;
  headline: string;
  url: string;
  publisher: string | null;
  published_at: string | null;
  title: string;
  idea: string;
  hook: string;
  script: string;
};

/** The card's starting state on the Content Plan page. */
export type NewsCardState =
  | { kind: "off" }
  | { kind: "no_profile" }
  | { kind: "ready"; suggestion: NewsSuggestion }
  | { kind: "done_today" }
  | { kind: "can_generate" };

const TABLE = "creator_news_suggestions";
const COLUMNS = "id, headline, url, publisher, published_at, title, idea, hook, script";
/** One new suggestion a day: after an answer, the next comes after this long. */
export const NEXT_SUGGESTION_AFTER_MS = 20 * 3_600_000;

function missingTable(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /creator_news_/.test(error.message ?? ""));
}

export async function newsCardState(userId: string, hasProfile: boolean): Promise<NewsCardState> {
  const admin = createAdminClient();
  const { data, error } = await admin.from(TABLE).select(`${COLUMNS}, status, created_at`).eq("user_id", userId).order("created_at", { ascending: false }).limit(1);
  if (error) {
    if (!missingTable(error)) log.error("news.suggestion_load_failed", { code: error.code });
    return { kind: "off" };
  }
  const latest = data?.[0];
  if (latest?.status === "pending") {
    const suggestion: NewsSuggestion = {
      id: latest.id, headline: latest.headline, url: latest.url, publisher: latest.publisher, published_at: latest.published_at,
      title: latest.title, idea: latest.idea, hook: latest.hook, script: latest.script,
    };
    return { kind: "ready", suggestion };
  }
  if (!hasProfile) return { kind: "no_profile" };
  if (latest && Date.now() - Date.parse(latest.created_at) < NEXT_SUGGESTION_AFTER_MS) return { kind: "done_today" };
  return { kind: "can_generate" };
}

export type CreateResult =
  | { ok: true; suggestion: NewsSuggestion }
  | { ok: false; reason: "not_ready" | "no_profile" | "no_niche" | "no_news" | "none_fits" | "ai_unavailable" | "save_failed" };

/** Picks a fresh headline in the creator's niches and has G write the video. One model call. */
export async function createSuggestion(userId: string, deadlineAt: number): Promise<CreateResult> {
  const admin = createAdminClient();
  const { data: offered, error } = await admin.from(TABLE).select("url").eq("user_id", userId).limit(2000);
  if (error) return { ok: false, reason: missingTable(error) ? "not_ready" : "save_failed" };

  const { terms } = await interestsFor(userId);
  if (!terms.length) return { ok: false, reason: "no_niche" };
  const candidates = await headlinesFor(terms, { days: 3, limit: NEWS_SCRIPT_CANDIDATES, excludeUrls: new Set((offered ?? []).map((r) => r.url)) });
  if (!candidates.length) return { ok: false, reason: "no_news" };

  const loaded = await loadPlanContext(userId);
  if (!loaded) return { ok: false, reason: "no_profile" };

  const written = await writeNewsScript(loaded.ctx, candidates.map((c) => ({ title: c.title, publisher: c.publisher })), { deadlineAt });
  if (!written.ok) return { ok: false, reason: written.reason };
  const chosen = candidates[written.script.pick - 1];

  const { data: row, error: insertError } = await admin
    .from(TABLE)
    .insert({
      user_id: userId,
      news_item_id: chosen.id,
      headline: chosen.title,
      url: chosen.url,
      publisher: chosen.publisher,
      published_at: chosen.published_at,
      term: chosen.term,
      title: written.script.title,
      idea: written.script.idea,
      hook: written.script.hook,
      script: written.script.script,
    })
    .select(COLUMNS)
    .single();
  if (insertError || !row) {
    log.error("news.suggestion_insert_failed", { code: insertError?.code });
    return { ok: false, reason: "save_failed" };
  }
  return { ok: true, suggestion: row };
}

export type AnswerResult = { ok: true; planDate?: string } | { ok: false; reason: "not_found" | "too_many" | "save_failed" };

/** "Add it to my plan": a Content Plan item on the nearest free day, with the headline as its news reference. */
export async function acceptSuggestion(userId: string, id: string): Promise<AnswerResult> {
  const admin = createAdminClient();
  const { data: s } = await admin.from(TABLE).select(`${COLUMNS}, status`).eq("id", id).eq("user_id", userId).maybeSingle();
  if (!s || s.status !== "pending") return { ok: false, reason: "not_found" };

  const today = new Date().toISOString().slice(0, 10);
  const [{ data: rows }, { data: kit }] = await Promise.all([
    admin.from("content_plan_items").select("plan_date").eq("user_id", userId).gte("plan_date", today),
    admin.from("media_kits").select("id").eq("creator_id", userId).eq("platform", "youtube").maybeSingle(),
  ]);
  const day = nearestFreeDay(today, new Set((rows ?? []).map((r) => String(r.plan_date))));
  if (!day) return { ok: false, reason: "too_many" };

  const { data: item, error } = await admin
    .from("content_plan_items")
    .insert({
      user_id: userId,
      media_kit_id: kit?.id ?? null,
      plan_date: day,
      status: "drafting",
      source: "ai",
      title: s.title.slice(0, PLAN_LIMITS.title),
      idea: s.idea.slice(0, PLAN_LIMITS.idea),
      hook: s.hook.slice(0, PLAN_LIMITS.hook),
      script: s.script.slice(0, PLAN_LIMITS.script),
      news_refs: [{ title: s.headline.slice(0, 300), source: s.publisher ?? "GDELT" }],
    })
    .select("id")
    .single();
  if (error || !item) {
    log.error("news.suggestion_accept_failed", { code: error?.code });
    return { ok: false, reason: error?.message?.includes("content_plan:too_many") ? "too_many" : "save_failed" };
  }
  const { error: updateError } = await admin
    .from(TABLE)
    .update({ status: "accepted", plan_item_id: item.id, decided_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
  if (updateError) log.error("news.suggestion_mark_failed", { code: updateError.code });
  return { ok: true, planDate: day };
}

/** "Not interested": it disappears and that headline is never offered again (unique per creator and link). */
export async function declineSuggestion(userId: string, id: string): Promise<AnswerResult> {
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .update({ status: "declined", decided_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("status", "pending")
    .select("id");
  if (error) {
    log.error("news.suggestion_decline_failed", { code: error.code });
    return { ok: false, reason: "save_failed" };
  }
  return data?.length ? { ok: true } : { ok: false, reason: "not_found" };
}
