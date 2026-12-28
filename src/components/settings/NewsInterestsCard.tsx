"use client";

import { useState, useTransition } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { useTaxonomy } from "@/components/TaxonomyProvider";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { Button } from "@/components/ui/Button";
import { NEWS_COPY, newsLang } from "@/lib/news/copy";
import { NEWS_TERMS_MAX, NEWS_TOPICS } from "@/lib/news/topics";
import type { Interests } from "@/lib/news/interests";
import { resetNewsInterests, saveNewsInterests } from "@/app/(app)/settings/news-actions";

/**
 * Settings → News for your niche (0065, CLAUDE.md §51). The creator sees the
 * niches and games G brings news for (detected from their channel until they
 * choose), ticks or unticks them, saves, or goes back to automatic. Creators
 * only (SettingsView decides). `initial` is undefined before 0065 is applied.
 */

const CATEGORY_ORDER = ["gaming", "esports", "tech", "entertainment", "education", "lifestyle", "beauty", "fitness", "finance", "food", "travel", "music"];
const GAME_ORDER = Object.keys(NEWS_TOPICS).filter((id) => !CATEGORY_ORDER.includes(id));

export function NewsInterestsCard({ initial }: { initial: Interests | undefined }) {
  const { locale } = useTranslation();
  const { label } = useTaxonomy();
  const c = NEWS_COPY[newsLang(locale)].settings;
  const [current, setCurrent] = useState<Interests | undefined>(initial);
  const [picked, setPicked] = useState<string[]>(initial?.terms ?? []);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!current) {
    return (
      <GlassPanel className="p-5">
        <h2 className="text-base font-semibold text-fg">{c.title}</h2>
        <p className="mt-1 text-sm text-fg-muted">{c.notReady}</p>
      </GlassPanel>
    );
  }

  const toggle = (id: string) => {
    setNotice(null);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= NEWS_TERMS_MAX ? p : [...p, id]));
  };

  const run = (fn: () => ReturnType<typeof saveNewsInterests>) =>
    start(async () => {
      setNotice(null);
      const r = await fn();
      if (!r.ok) {
        setNotice(r.reason === "limited" ? c.limited : r.reason === "not_ready" ? c.notReady : c.failed);
        return;
      }
      setCurrent(r.interests);
      setPicked(r.interests.terms);
      setNotice(c.saved);
    });

  const chip = (id: string) => {
    const on = picked.includes(id);
    return (
      <button
        key={id}
        type="button"
        aria-pressed={on}
        onClick={() => toggle(id)}
        className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-forest bg-forest text-white dark:border-brand-green dark:bg-brand-green dark:text-ink" : "border-line-strong bg-surface text-fg hover:bg-surface-hover"}`}
      >
        {label(id)}
      </button>
    );
  };

  const changed = picked.join(",") !== current.terms.join(",");

  return (
    <GlassPanel className="p-5">
      <h2 className="text-base font-semibold text-fg">{c.title}</h2>
      <p className="mt-1 text-sm text-fg-muted">{c.intro}</p>
      <p className="mt-1 text-xs text-fg-muted">{current.chosen ? c.chosen : c.auto} {c.max(NEWS_TERMS_MAX)}</p>

      <p className="mt-4 text-xs font-semibold text-fg">{c.categories}</p>
      <div className="mt-2 flex flex-wrap gap-2">{CATEGORY_ORDER.map(chip)}</div>
      <p className="mt-4 text-xs font-semibold text-fg">{c.games}</p>
      <div className="mt-2 flex flex-wrap gap-2">{GAME_ORDER.map(chip)}</div>

      {picked.length === 0 ? <p className="mt-3 text-sm text-fg-muted">{c.none}</p> : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button fullWidth={false} disabled={pending || !changed || picked.length === 0} onClick={() => run(() => saveNewsInterests(picked))}>
          {pending ? c.saving : c.save}
        </Button>
        {current.chosen ? (
          <Button fullWidth={false} variant="outline" disabled={pending} onClick={() => run(() => resetNewsInterests())}>
            {c.reset}
          </Button>
        ) : null}
      </div>
      {notice ? <p className="mt-2 text-sm text-fg-muted" role="status">{notice}</p> : null}
    </GlassPanel>
  );
}
