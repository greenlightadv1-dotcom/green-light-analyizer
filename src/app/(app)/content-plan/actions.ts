"use server";

import { revalidatePath } from "next/cache";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { maskSensitiveData } from "@/lib/mask";
import type { PlanErrorCode } from "@/lib/content-plan/copy";
import { checkPlanAi, checkPlanWrite } from "@/lib/content-plan/limits";
import { loadPlanContext } from "@/lib/content-plan/context";
import { generateMonthPlan, generateSections, SECTION_KEYS, forModel, type SectionKey } from "@/lib/content-plan/generate";
import { parsePlanPatch, pickPlanDays, isIsoDate, PLAN_LIMITS, type PlanItem } from "@/lib/content-plan/rules";

/**
 * Content Plan server actions (migration 0047).
 *
 * Every action: requireRole("creator") (a locked or pending account never gets
 * here: requireProfile redirects it), the actor is the SESSION's id and never a
 * form field, writes use the service role filtered by that id, and a plain
 * `.eq("user_id", profile.id)` is what makes cross-user access impossible.
 * Nothing logs a prompt, a script or a model answer.
 */

export type PlanResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: PlanErrorCode };
const err = (error: PlanErrorCode): { ok: false; error: PlanErrorCode } => ({ ok: false, error });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNS = "id, user_id, media_kit_id, plan_date, status, source, title, idea, hook, scenes, script, thumbnail_brief, news_refs, created_at, updated_at";
const SECTION_SET = new Set<string>(SECTION_KEYS);
/** The model call's own deadline inside a 60 s function. */
const AI_BUDGET_MS = 50_000;

const todayUtc = () => new Date().toISOString().slice(0, 10);

/** Creator-typed text is masked before it can reach a model or be stored. */
function maskPatch<T extends Record<string, unknown>>(patch: T): T {
  const out: Record<string, unknown> = { ...patch };
  for (const key of ["title", "idea", "hook", "script", "thumbnail_brief"]) {
    if (typeof out[key] === "string") out[key] = maskSensitiveData(out[key] as string).maskedText;
  }
  if (Array.isArray(out.scenes)) {
    out.scenes = (out.scenes as { see: string; say: string; seconds: number | null }[]).map((s) => ({
      ...s,
      see: maskSensitiveData(s.see).maskedText,
      say: maskSensitiveData(s.say).maskedText,
    }));
  }
  return out as T;
}

export async function generateMonthPlanAction(): Promise<PlanResult<{ added: number }>> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/content-plan");
  const limit = await checkPlanAi("month", profile.id);
  if (!limit.ok) return err(limit.error);

  const loaded = await loadPlanContext(profile.id);
  if (!loaded) return err("no_profile");

  const admin = createAdminClient();
  const { data: rows } = await admin.from("content_plan_items").select("plan_date").eq("user_id", profile.id);
  const occupied = new Set((rows ?? []).map((r) => String(r.plan_date)));
  const days = pickPlanDays(todayUtc(), occupied);
  if (days.length === 0) return err("too_many");

  const result = await generateMonthPlan(loaded.ctx, { deadlineAt: Date.now() + AI_BUDGET_MS, count: days.length });
  if (!result.ok) return err(result.reason);

  const toInsert = result.ideas.slice(0, days.length).map((idea, i) => ({
    user_id: profile.id,
    media_kit_id: loaded.kitId,
    plan_date: days[i],
    status: "idea" as const,
    source: "ai" as const,
    title: maskSensitiveData(idea.title).maskedText.slice(0, PLAN_LIMITS.title),
    idea: maskSensitiveData(idea.idea).maskedText.slice(0, PLAN_LIMITS.idea),
    news_refs: idea.news_refs,
  }));
  const { error } = await admin.from("content_plan_items").insert(toInsert);
  if (error) {
    log.error("content_plan.insert_failed", { code: error.code });
    return err(error.message?.includes("content_plan:too_many") ? "too_many" : "save_failed");
  }
  revalidatePath("/content-plan");
  return { ok: true, added: toInsert.length };
}

export async function createPlanItem(input: { plan_date: string; title?: string }): Promise<PlanResult<{ id: string }>> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/content-plan");
  if (!isIsoDate(input?.plan_date)) return err("invalid");
  const w = await checkPlanWrite(profile.id);
  if (!w.ok) return err(w.error);
  const parsed = parsePlanPatch({ title: input.title ?? "" });
  if (!parsed.ok) return err(parsed.error);
  const { data, error } = await createAdminClient()
    .from("content_plan_items")
    .insert({ user_id: profile.id, plan_date: input.plan_date, source: "manual", status: "idea", title: maskPatch(parsed.value).title ?? "" })
    .select("id")
    .single();
  if (error || !data) {
    log.error("content_plan.create_failed", { code: error?.code });
    return err(error?.message?.includes("content_plan:too_many") ? "too_many" : "save_failed");
  }
  revalidatePath("/content-plan");
  return { ok: true, id: data.id as string };
}

/** Autosave: only the fields sent are written. */
export async function savePlanItem(id: string, patch: Record<string, unknown>): Promise<PlanResult> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/content-plan");
  if (typeof id !== "string" || !UUID.test(id)) return err("invalid");
  const parsed = parsePlanPatch(patch ?? {});
  if (!parsed.ok) return err(parsed.error);
  if (Object.keys(parsed.value).length === 0) return { ok: true };
  const w = await checkPlanWrite(profile.id);
  if (!w.ok) return err(w.error);
  const { data, error } = await createAdminClient()
    .from("content_plan_items")
    .update(maskPatch(parsed.value))
    .eq("id", id)
    .eq("user_id", profile.id)
    .select("id");
  if (error) {
    log.error("content_plan.save_failed", { code: error.code });
    return err("save_failed");
  }
  if (!data?.length) return err("not_found");
  return { ok: true };
}

export async function deletePlanItem(id: string): Promise<PlanResult> {
  const profile = await requireRole("creator");
  if (typeof id !== "string" || !UUID.test(id)) return err("invalid");
  const w = await checkPlanWrite(profile.id);
  if (!w.ok) return err(w.error);
  const { data, error } = await createAdminClient().from("content_plan_items").delete().eq("id", id).eq("user_id", profile.id).select("id");
  if (error) {
    log.error("content_plan.delete_failed", { code: error.code });
    return err("save_failed");
  }
  if (!data?.length) return err("not_found");
  revalidatePath("/content-plan");
  return { ok: true };
}

/**
 * Generate some or all sections of one idea. The result is returned AND saved,
 * so a reload keeps it; the fields the creator already filled are only
 * overwritten for the sections asked for.
 */
export async function generateItemSections(id: string, sections: string[]): Promise<PlanResult<{ item: PlanItem }>> {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/content-plan");
  if (typeof id !== "string" || !UUID.test(id) || !Array.isArray(sections)) return err("invalid");
  const wanted = [...new Set(sections)].filter((s): s is SectionKey => SECTION_SET.has(s));
  if (wanted.length === 0 || wanted.length !== sections.length) return err("invalid");

  const admin = createAdminClient();
  const { data: row } = await admin.from("content_plan_items").select(COLUMNS).eq("id", id).eq("user_id", profile.id).maybeSingle();
  if (!row) return err("not_found");
  const item = row as unknown as PlanItem;

  const limit = await checkPlanAi("section", profile.id);
  if (!limit.ok) return err(limit.error);
  const loaded = await loadPlanContext(profile.id);
  if (!loaded) return err("no_profile");

  const result = await generateSections(
    loaded.ctx,
    {
      title: forModel(item.title, PLAN_LIMITS.title),
      idea: forModel(item.idea, PLAN_LIMITS.idea),
      hook: forModel(item.hook, PLAN_LIMITS.hook),
      scenes: item.scenes,
      script: forModel(item.script, 4000),
      thumbnail_brief: forModel(item.thumbnail_brief, PLAN_LIMITS.thumbnail),
      news_refs: item.news_refs,
    },
    wanted,
    { deadlineAt: Date.now() + AI_BUDGET_MS },
  );
  if (!result.ok) return err(result.reason);

  const parsed = parsePlanPatch(result.sections as Record<string, unknown>);
  if (!parsed.ok || Object.keys(parsed.value).length === 0) return err("empty");
  const { data: saved, error } = await admin
    .from("content_plan_items")
    .update(maskPatch(parsed.value))
    .eq("id", id)
    .eq("user_id", profile.id)
    .select(COLUMNS)
    .maybeSingle();
  if (error || !saved) {
    log.error("content_plan.section_save_failed", { code: error?.code });
    return err("save_failed");
  }
  return { ok: true, item: saved as unknown as PlanItem };
}
