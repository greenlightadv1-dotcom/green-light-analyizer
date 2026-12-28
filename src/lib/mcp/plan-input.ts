import { maskSensitiveData } from "../mask.ts";
import { PLAN_LIMITS, isIsoDate, parsePlanPatch, parseScenes, type Scene } from "../content-plan/rules.ts";

/**
 * Validation for the connector's add_to_content_plan tool (owner-requested,
 * 2026-12-28, CLAUDE.md §46): Claude adds ideas to the creator's own Content
 * Plan when they ask. The same limits and cleaning as the site's own editor
 * (content-plan/rules.ts), contact details masked as on the site. Pure,
 * tested in plan-input.test.ts.
 */

export const MAX_ITEMS_PER_CALL = 31;
/** A plan is for what comes next: a little slack for "yesterday", up to a year ahead. */
export const DAYS_BACK = 7;
export const DAYS_AHEAD = 366;

export type NewPlanItem = {
  plan_date: string;
  title: string;
  idea: string;
  hook: string;
  script: string;
  thumbnail_brief: string;
  scenes: Scene[];
};

export type PlanInputResult = { ok: true; items: NewPlanItem[] } | { ok: false; error: string };

const DAY_MS = 86_400_000;
const mask = (s: string) => maskSensitiveData(s).maskedText;

export function readPlanItems(input: unknown, today: Date): PlanInputResult {
  const raw = (input as Record<string, unknown> | null)?.items;
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, error: '"items" must be a list of 1 to 31 plan items.' };
  if (raw.length > MAX_ITEMS_PER_CALL) return { ok: false, error: `Add at most ${MAX_ITEMS_PER_CALL} items at a time.` };
  const start = today.toISOString().slice(0, 10);
  const min = new Date(Date.parse(`${start}T00:00:00Z`) - DAYS_BACK * DAY_MS).toISOString().slice(0, 10);
  const max = new Date(Date.parse(`${start}T00:00:00Z`) + DAYS_AHEAD * DAY_MS).toISOString().slice(0, 10);
  const items: NewPlanItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const n = i + 1;
    const r = raw[i];
    if (!r || typeof r !== "object" || Array.isArray(r)) return { ok: false, error: `Item ${n} must be an object.` };
    const o = r as Record<string, unknown>;
    if (!isIsoDate(o.date)) return { ok: false, error: `Item ${n}: "date" must be a day as YYYY-MM-DD.` };
    if (o.date < min || o.date > max) return { ok: false, error: `Item ${n}: the date must be between ${min} and ${max}.` };
    const patch = parsePlanPatch({
      title: o.title,
      ...(o.idea !== undefined ? { idea: o.idea } : {}),
      ...(o.hook !== undefined ? { hook: o.hook } : {}),
      ...(o.script !== undefined ? { script: o.script } : {}),
      ...(o.thumbnail_brief !== undefined ? { thumbnail_brief: o.thumbnail_brief } : {}),
    });
    if (!patch.ok) {
      return { ok: false, error: patch.error === "too_long" ? `Item ${n} is too long (title ${PLAN_LIMITS.title}, idea ${PLAN_LIMITS.idea}, hook ${PLAN_LIMITS.hook}, script ${PLAN_LIMITS.script} characters).` : `Item ${n}: title, idea, hook, script and thumbnail_brief must be text.` };
    }
    const title = patch.value.title ?? "";
    if (!title) return { ok: false, error: `Item ${n} needs a title.` };
    let scenes: Scene[] = [];
    if (o.scenes !== undefined) {
      const parsed = parseScenes(o.scenes);
      if (!parsed) return { ok: false, error: `Item ${n}: "scenes" must be up to ${PLAN_LIMITS.scenes} items of {see, say, seconds}.` };
      scenes = parsed.map((s) => ({ ...s, see: mask(s.see), say: mask(s.say) }));
    }
    items.push({
      plan_date: o.date,
      title: mask(title).slice(0, PLAN_LIMITS.title),
      idea: mask(patch.value.idea ?? "").slice(0, PLAN_LIMITS.idea),
      hook: mask(patch.value.hook ?? "").slice(0, PLAN_LIMITS.hook),
      script: mask(patch.value.script ?? "").slice(0, PLAN_LIMITS.script),
      thumbnail_brief: mask(patch.value.thumbnail_brief ?? "").slice(0, PLAN_LIMITS.thumbnail),
      scenes,
    });
  }
  return { ok: true, items };
}

/** The same day and title (case and spacing ignored) is one item: a repeated call adds nothing twice. */
export function planKey(date: string, title: string): string {
  return `${date}|${title.toLowerCase().replace(/\s+/g, " ").trim()}`;
}

export const EDITABLE_STATUSES = ["idea", "drafting", "ready", "published"] as const;

export type PlanEdit = Partial<Omit<NewPlanItem, "plan_date"> & { plan_date: string; status: (typeof EDITABLE_STATUSES)[number] }>;
export type PlanEditResult = { ok: true; patch: PlanEdit } | { ok: false; error: string };

/**
 * One edit to an item the creator already has. Only the fields sent change,
 * the same rule as the site's autosave (parsePlanPatch); a field sent as ""
 * clears it, except the title, which an item always keeps.
 */
export function readPlanEdit(input: unknown, today: Date): PlanEditResult {
  const o = (input ?? {}) as Record<string, unknown>;
  const fields = ["title", "idea", "hook", "script", "thumbnail_brief"] as const;
  const sent = Object.fromEntries(fields.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
  const parsed = parsePlanPatch(sent);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error === "too_long" ? `Too long (title ${PLAN_LIMITS.title}, idea ${PLAN_LIMITS.idea}, hook ${PLAN_LIMITS.hook}, script ${PLAN_LIMITS.script} characters).` : "title, idea, hook, script and thumbnail_brief must be text." };
  }
  const patch: PlanEdit = {};
  for (const k of fields) {
    const v = parsed.value[k];
    if (v !== undefined) patch[k] = mask(v);
  }
  if ("title" in sent && !patch.title) return { ok: false, error: "The title can't be empty." };
  if (o.scenes !== undefined) {
    const scenes = parseScenes(o.scenes);
    if (!scenes) return { ok: false, error: `"scenes" must be up to ${PLAN_LIMITS.scenes} items of {see, say, seconds}.` };
    patch.scenes = scenes.map((s) => ({ ...s, see: mask(s.see), say: mask(s.say) }));
  }
  if (o.status !== undefined) {
    if (typeof o.status !== "string" || !(EDITABLE_STATUSES as readonly string[]).includes(o.status)) return { ok: false, error: `"status" must be one of ${EDITABLE_STATUSES.join(", ")}.` };
    patch.status = o.status as PlanEdit["status"];
  }
  if (o.date !== undefined) {
    if (!isIsoDate(o.date)) return { ok: false, error: '"date" must be a day as YYYY-MM-DD.' };
    const start = Date.parse(`${today.toISOString().slice(0, 10)}T00:00:00Z`);
    const min = new Date(start - DAYS_BACK * DAY_MS).toISOString().slice(0, 10);
    const max = new Date(start + DAYS_AHEAD * DAY_MS).toISOString().slice(0, 10);
    if (o.date < min || o.date > max) return { ok: false, error: `The date must be between ${min} and ${max}.` };
    patch.plan_date = o.date;
  }
  if (Object.keys(patch).length === 0) return { ok: false, error: "Send at least one field to change." };
  return { ok: true, patch };
}

export type PlanRow = { id: string; plan_date: string; title: string; status?: string };
export type PickResult =
  | { ok: true; item: PlanRow }
  | { ok: false; reason: "none" | "several"; candidates: PlanRow[] };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Finds the one item the creator means by its day ("the idea on Friday"),
 * narrowed by words of its title when the day has several. Never guesses:
 * none, or more than one left, comes back for Claude to ask the creator.
 * An exact title wins over a partial one.
 */
export function pickPlanItem(rows: PlanRow[], titleHint: string | null): PickResult {
  if (!titleHint) return rows.length === 1 ? { ok: true, item: rows[0] } : { ok: false, reason: rows.length ? "several" : "none", candidates: rows };
  const hint = norm(titleHint);
  const exact = rows.filter((r) => norm(r.title) === hint);
  if (exact.length === 1) return { ok: true, item: exact[0] };
  const partial = rows.filter((r) => norm(r.title).includes(hint));
  if (partial.length === 1) return { ok: true, item: partial[0] };
  return { ok: false, reason: partial.length ? "several" : "none", candidates: partial.length ? partial : rows };
}
