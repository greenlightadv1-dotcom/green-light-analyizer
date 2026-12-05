/**
 * Content Plan rules (migration 0047): the shapes, limits and validation for
 * calendar items. Pure and dependency-free so it is unit-tested directly and
 * shared by the server actions and the client editor.
 *
 * A plan item is the creator's own work. Nothing here knows about YouTube.
 */

export const PLAN_STATUSES = ["idea", "drafting", "ready", "published"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export const PLAN_LIMITS = {
  title: 160,
  idea: 1000,
  hook: 2000,
  script: 20_000,
  thumbnail: 3000,
  sceneText: 600,
  scenes: 30,
  maxSeconds: 3600,
  newsRefs: 8,
} as const;

export type Scene = { see: string; say: string; seconds: number | null };
export type NewsRef = { title: string; source: string };

export type PlanItem = {
  id: string;
  user_id: string;
  media_kit_id: string | null;
  plan_date: string;
  status: PlanStatus;
  source: "ai" | "manual";
  title: string;
  idea: string;
  hook: string;
  scenes: Scene[];
  script: string;
  thumbnail_brief: string;
  news_refs: NewsRef[];
  created_at: string;
  updated_at: string;
};

/** The text fields a creator (or the AI) can edit. */
export type PlanPatch = Partial<{
  title: string;
  idea: string;
  hook: string;
  scenes: Scene[];
  script: string;
  thumbnail_brief: string;
  status: PlanStatus;
  plan_date: string;
}>;

// Control characters except tab/newline: they have no place in a plan and
// would only confuse a model or a renderer.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** One line: control characters out, whitespace collapsed, capped. */
export function cleanLine(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(CONTROL, "").replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Several lines: control characters out, line breaks kept, capped. */
export function cleanLong(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(CONTROL, "").trim().slice(0, max) : "";
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Strict: anything that is not a list of well-formed scenes is refused, never repaired. */
export function parseScenes(value: unknown): Scene[] | null {
  if (!Array.isArray(value) || value.length > PLAN_LIMITS.scenes) return null;
  const out: Scene[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") return null;
    const s = raw as Record<string, unknown>;
    if (typeof s.see !== "string" || typeof s.say !== "string") return null;
    let seconds: number | null = null;
    if (s.seconds !== null && s.seconds !== undefined && s.seconds !== "") {
      const n = Number(s.seconds);
      if (!Number.isFinite(n) || n < 0 || n > PLAN_LIMITS.maxSeconds) return null;
      seconds = Math.round(n);
    }
    out.push({ see: cleanLong(s.see, PLAN_LIMITS.sceneText), say: cleanLong(s.say, PLAN_LIMITS.sceneText), seconds });
  }
  return out;
}

export function parseNewsRefs(value: unknown): NewsRef[] {
  if (!Array.isArray(value)) return [];
  const out: NewsRef[] = [];
  for (const raw of value) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const title = cleanLine(r.title, 200);
    if (title) out.push({ title, source: cleanLine(r.source, 80) });
    if (out.length >= PLAN_LIMITS.newsRefs) break;
  }
  return out;
}

export type PatchResult = { ok: true; value: PlanPatch } | { ok: false; error: "invalid" | "too_long" };

/**
 * Validates an edit. Only the keys present are returned, so a save of the
 * title never rewrites the script. Over-long text is refused rather than
 * silently cut: an autosave that quietly drops the end of a script is worse
 * than an error the creator can see.
 */
export function parsePlanPatch(input: Record<string, unknown>): PatchResult {
  const value: PlanPatch = {};
  const text = (key: "title" | "idea" | "hook" | "script" | "thumbnail_brief", max: number, line: boolean): boolean => {
    if (!(key in input)) return true;
    const raw = input[key];
    if (typeof raw !== "string") return false;
    if (raw.length > max * 2) return false; // a huge paste: refuse outright
    value[key] = line ? cleanLine(raw, max) : cleanLong(raw, max);
    return true;
  };
  if (!text("title", PLAN_LIMITS.title, true)) return { ok: false, error: "invalid" };
  if (!text("idea", PLAN_LIMITS.idea, false)) return { ok: false, error: "invalid" };
  if (!text("hook", PLAN_LIMITS.hook, false)) return { ok: false, error: "invalid" };
  if (!text("script", PLAN_LIMITS.script, false)) return { ok: false, error: "invalid" };
  if (!text("thumbnail_brief", PLAN_LIMITS.thumbnail, false)) return { ok: false, error: "invalid" };

  for (const [key, max] of [["title", PLAN_LIMITS.title], ["idea", PLAN_LIMITS.idea], ["hook", PLAN_LIMITS.hook], ["script", PLAN_LIMITS.script], ["thumbnail_brief", PLAN_LIMITS.thumbnail]] as const) {
    const raw = input[key];
    if (typeof raw === "string" && raw.replace(/\r\n?/g, "\n").trim().length > max) return { ok: false, error: "too_long" };
  }

  if ("scenes" in input) {
    const scenes = parseScenes(input.scenes);
    if (!scenes) return { ok: false, error: "invalid" };
    value.scenes = scenes;
  }
  if ("status" in input) {
    if (!(PLAN_STATUSES as readonly unknown[]).includes(input.status)) return { ok: false, error: "invalid" };
    value.status = input.status as PlanStatus;
  }
  if ("plan_date" in input) {
    if (!isIsoDate(input.plan_date)) return { ok: false, error: "invalid" };
    value.plan_date = input.plan_date;
  }
  return { ok: true, value };
}

const DAY_MS = 86_400_000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/**
 * The days a month plan fills: `count` days spread over the next `span` days,
 * starting tomorrow, skipping days that already hold an item. Fewer are
 * returned when the calendar is already full; never a day twice.
 */
export function pickPlanDays(today: string, occupied: ReadonlySet<string>, count = 12, span = 30): string[] {
  const free: string[] = [];
  for (let i = 1; i <= span; i++) {
    const day = addDays(today, i);
    if (!occupied.has(day)) free.push(day);
  }
  if (free.length <= count) return free;
  const picked: string[] = [];
  for (let k = 0; k < count; k++) picked.push(free[Math.floor(((k + 0.5) * free.length) / count)]);
  return [...new Set(picked)];
}
