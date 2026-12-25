"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/components/LocaleProvider";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { Button } from "@/components/ui/Button";
import { planCopy, type PlanCopy } from "@/lib/content-plan/copy";
import { PLAN_LIMITS, PLAN_STATUSES, type PlanItem, type Scene } from "@/lib/content-plan/rules";
import { createPlanItem, deletePlanItem, generateItemSections, savePlanItem } from "@/app/(app)/content-plan/actions";

type SaveState = "idle" | "saving" | "saved" | "error";
type Mode = "ai" | "manual";

const FIELD =
  "w-full rounded-control border border-line-strong bg-surface px-3 py-3 text-base leading-relaxed text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-green";

/** One idea: every field autosaves; every AI section can be regenerated on its own. */
function ItemEditor({ initial, c, aiAvailable, demo }: { initial: PlanItem; c: PlanCopy; aiAvailable: boolean; demo: boolean }) {
  const router = useRouter();
  const [item, setItem] = useState(initial);
  const [mode, setMode] = useState<Mode>(aiAvailable ? "ai" : "manual");
  const [save, setSave] = useState<SaveState>("idle");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Record<string, unknown>>({});

  const flush = useCallback(async () => {
    const patch = pending.current;
    pending.current = {};
    if (Object.keys(patch).length === 0 || demo) return;
    setSave("saving");
    const res = await savePlanItem(initial.id, patch);
    if (res.ok) setSave("saved");
    else {
      setSave("error");
      setError(c.errors[res.error]);
    }
  }, [initial.id, c, demo]);

  // Never lose a pending edit on unmount or navigation.
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    void flush();
  }, [flush]);

  const edit = (patch: Partial<PlanItem>) => {
    setItem((cur) => ({ ...cur, ...patch }));
    setError(null);
    Object.assign(pending.current, patch);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 800);
  };

  const generate = async (sections: string[]) => {
    if (demo) return;
    setBusy(sections.join(","));
    setError(null);
    await flush();
    const res = await generateItemSections(initial.id, sections);
    setBusy(null);
    if (res.ok) {
      setItem(res.item);
      setSave("saved");
    } else setError(c.errors[res.error]);
  };

  const remove = async () => {
    if (!window.confirm(c.confirmDelete)) return;
    if (!demo) {
      const res = await deletePlanItem(initial.id);
      if (!res.ok) return setError(c.errors[res.error]);
    }
    router.refresh();
  };

  const regen = (key: string) =>
    mode === "ai" ? (
      <button type="button" disabled={!!busy} onClick={() => void generate([key])} className="inline-flex h-11 items-center rounded-full border border-line-strong px-4 text-sm font-semibold text-fg hover:bg-surface-hover disabled:opacity-50">
        {busy === key ? c.working : c.regenerate}
      </button>
    ) : null;

  const setScene = (i: number, patch: Partial<Scene>) => edit({ scenes: item.scenes.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const moveScene = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= item.scenes.length) return;
    const next = [...item.scenes];
    [next[i], next[j]] = [next[j], next[i]];
    edit({ scenes: next });
  };

  return (
    <GlassPanel className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-fg-muted">{item.source === "ai" ? c.sourceAi : c.sourceManual}</span>
        <span role="status" className="text-sm text-fg-muted">{save === "saving" ? c.saving : save === "saved" ? c.saved : ""}</span>
      </div>

      <div className="flex gap-2" role="group">
        {(["ai", "manual"] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} disabled={m === "ai" && !aiAvailable} onClick={() => setMode(m)}
            className={`h-11 flex-1 rounded-full px-4 text-sm font-semibold sm:flex-none ${mode === m ? "bg-forest text-white dark:bg-brand-green dark:text-ink" : "border border-line-strong text-fg"} disabled:opacity-50`}>
            {m === "ai" ? c.modeAi : c.modeManual}
          </button>
        ))}
      </div>

      {mode === "ai" ? (
        <div className="space-y-2">
          <Button type="button" disabled={!!busy} onClick={() => void generate(["title", "hook", "scenes", "script", "thumbnail"])}>
            {busy ? c.filling : c.fillAll}
          </Button>
          <p className="text-sm text-fg-muted">
            {c.aiNote}{" "}
            <Link href="/privacy" className="font-semibold text-accent underline">{c.policyLink}</Link>
          </p>
        </div>
      ) : null}

      {error ? <p role="alert" className="rounded-control bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}

      <label className="block space-y-1">
        <span className="text-sm font-semibold text-fg">{c.fields.title}</span>
        <input dir="auto" className={FIELD} maxLength={PLAN_LIMITS.title} value={item.title} placeholder={c.placeholders.title} onChange={(e) => edit({ title: e.target.value })} />
      </label>
      {regen("title")}

      <label className="block space-y-1">
        <span className="text-sm font-semibold text-fg">{c.fields.idea}</span>
        <textarea dir="auto" rows={3} className={FIELD} maxLength={PLAN_LIMITS.idea} value={item.idea} placeholder={c.placeholders.idea} onChange={(e) => edit({ idea: e.target.value })} />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-semibold text-fg">{c.fields.hook}</span>
        <textarea dir="auto" rows={3} className={FIELD} maxLength={PLAN_LIMITS.hook} value={item.hook} placeholder={c.placeholders.hook} onChange={(e) => edit({ hook: e.target.value })} />
      </label>
      {regen("hook")}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-fg">{c.fields.scenes}</h3>
        {item.scenes.map((s, i) => (
          <div key={i} className="space-y-2 rounded-control border border-line p-3">
            <p className="text-sm font-semibold text-fg">{c.scene.n(i + 1)}</p>
            <textarea dir="auto" rows={2} aria-label={c.scene.see} placeholder={c.scene.see} maxLength={PLAN_LIMITS.sceneText} className={FIELD} value={s.see} onChange={(e) => setScene(i, { see: e.target.value })} />
            <textarea dir="auto" rows={2} aria-label={c.scene.say} placeholder={c.scene.say} maxLength={PLAN_LIMITS.sceneText} className={FIELD} value={s.say} onChange={(e) => setScene(i, { say: e.target.value })} />
            <div className="flex flex-wrap items-center gap-2">
              <input type="number" inputMode="numeric" min={0} max={PLAN_LIMITS.maxSeconds} aria-label={c.scene.seconds} placeholder={c.scene.seconds} className={`${FIELD} !w-24`} value={s.seconds ?? ""} onChange={(e) => setScene(i, { seconds: e.target.value === "" ? null : Math.max(0, Math.min(PLAN_LIMITS.maxSeconds, Number(e.target.value))) })} />
              <button type="button" onClick={() => moveScene(i, -1)} className="h-11 rounded-full border border-line-strong px-4 text-sm text-fg">{c.scene.up}</button>
              <button type="button" onClick={() => moveScene(i, 1)} className="h-11 rounded-full border border-line-strong px-4 text-sm text-fg">{c.scene.down}</button>
              <button type="button" onClick={() => edit({ scenes: item.scenes.filter((_, k) => k !== i) })} className="h-11 rounded-full px-4 text-sm font-semibold text-danger">{c.scene.remove}</button>
            </div>
          </div>
        ))}
        {item.scenes.length < PLAN_LIMITS.scenes ? (
          <button type="button" onClick={() => edit({ scenes: [...item.scenes, { see: "", say: "", seconds: null }] })} className="h-11 rounded-full border border-line-strong px-5 text-sm font-semibold text-fg">{c.scene.add}</button>
        ) : null}
        <div>{regen("scenes")}</div>
      </div>

      <label className="block space-y-1">
        <span className="text-sm font-semibold text-fg">{c.fields.script}</span>
        <textarea dir="auto" rows={10} className={FIELD} maxLength={PLAN_LIMITS.script} value={item.script} placeholder={c.placeholders.script} onChange={(e) => edit({ script: e.target.value })} />
      </label>
      {regen("script")}

      <label className="block space-y-1">
        <span className="text-sm font-semibold text-fg">{c.fields.thumbnail}</span>
        <textarea dir="auto" rows={4} className={FIELD} maxLength={PLAN_LIMITS.thumbnail} value={item.thumbnail_brief} placeholder={c.placeholders.thumbnail} onChange={(e) => edit({ thumbnail_brief: e.target.value })} />
      </label>
      {regen("thumbnail")}

      {item.news_refs.length ? (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-fg">{c.newsUsed}</h3>
          <ul className="list-disc ps-5 text-sm text-fg-muted">
            {item.news_refs.map((n, i) => <li key={i} dir="auto">{n.title}{n.source ? ` — ${n.source}` : ""}</li>)}
          </ul>
        </div>
      ) : null}

      <label className="block space-y-1">
        <span className="text-sm font-semibold text-fg">{c.fields.status}</span>
        <select className={FIELD} value={item.status} onChange={(e) => edit({ status: e.target.value as PlanItem["status"] })}>
          {PLAN_STATUSES.map((s) => <option key={s} value={s} className="bg-surface text-fg">{c.status[s]}</option>)}
        </select>
      </label>

      <button type="button" onClick={() => void remove()} className="h-11 rounded-full px-4 text-sm font-semibold text-danger">{c.deleteItem}</button>
    </GlassPanel>
  );
}

export function PrepRoom({ date, items, hasProfile, basePath = "/content-plan", demo = false }: { date: string; items: PlanItem[]; hasProfile: boolean; basePath?: string; demo?: boolean }) {
  const { locale } = useTranslation();
  const c = planCopy(locale);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const add = async () => {
    if (demo) return;
    setAdding(true);
    const res = await createPlanItem({ plan_date: date });
    setAdding(false);
    if (res.ok) router.refresh();
    else setError(c.errors[res.error]);
  };

  return (
    <div className="space-y-4">
      <Link href={`${basePath}?month=${date.slice(0, 7)}`} className="inline-flex h-11 items-center text-sm font-semibold text-accent">
        <span aria-hidden="true" className="me-1 rtl:rotate-180">‹</span>{c.back}
      </Link>
      <h1 className="text-2xl font-bold text-fg">{c.dayHeading} · {date}</h1>
      {error ? <p role="alert" className="rounded-control bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
      {items.length === 0 ? <p className="text-base text-fg-muted">{c.noItemsDay}</p> : null}
      {items.map((it) => <ItemEditor key={it.id} initial={it} c={c} aiAvailable={hasProfile} demo={demo} />)}
      <Button type="button" variant="outline" disabled={adding} onClick={() => void add()}>{c.addIdea}</Button>
    </div>
  );
}
