"use client";

import Link from "next/link";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import type { DealProgress } from "@/lib/deals/progress";

/**
 * The deal's progress line and money status (v0.1.1), at the top of the Deal
 * Room so both sides see where the deal is on every tab. Built on the server
 * (lib/deals/progress.ts); this only draws it. The buttons for a
 * collaboration's money steps stay on the collaboration page.
 */
export function DealProgressCard({ progress, basePath = "" }: { progress: DealProgress; basePath?: string }) {
  const { t, locale } = useTranslation();
  const k = "dealProgress.";
  const due = progress.dueAt
    ? new Date(progress.dueAt).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Africa/Cairo",
      })
    : null;

  return (
    <GlassPanel className="mb-4 p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-fg">{t(`${k}title`)}</h2>
      {progress.steps.length ? (
        <ol className="mt-3 flex items-start gap-1 overflow-x-auto pb-1" aria-label={t(`${k}title`)}>
          {progress.steps.map((s, i) => {
            const dot =
              s.state === "done"
                ? "bg-brand-green text-ink"
                : s.state === "current"
                  ? "bg-forest text-white ring-4 ring-brand-green/30 dark:bg-brand-green dark:text-ink"
                  : s.state === "problem"
                    ? "bg-warning text-white"
                    : "border border-line-strong bg-surface text-fg-muted";
            return (
              <li key={s.key} className="flex min-w-[4.75rem] flex-1 flex-col items-center text-center" aria-current={s.state === "current" ? "step" : undefined}>
                <div className="flex w-full items-center">
                  <span className={`h-0.5 flex-1 ${i === 0 ? "opacity-0" : progress.steps[i - 1].state === "done" ? "bg-brand-green" : "bg-line"}`} />
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${dot}`}>
                    {s.state === "done" ? "✓" : s.state === "problem" ? "!" : i + 1}
                  </span>
                  <span className={`h-0.5 flex-1 ${i === progress.steps.length - 1 ? "opacity-0" : s.state === "done" ? "bg-brand-green" : "bg-line"}`} />
                </div>
                <span className={`mt-1.5 text-[11px] leading-tight ${s.state === "current" || s.state === "problem" ? "font-semibold text-fg" : "text-fg-muted"}`}>
                  {t(`${k}steps.${s.key}`)}
                </span>
                <span className="sr-only">{t(`${k}stepState.${s.state}`)}</span>
              </li>
            );
          })}
        </ol>
      ) : null}

      <div className="mt-3 rounded-control border border-line bg-surface-soft p-3">
        <p className="text-xs font-medium text-fg-muted">{t(`${k}moneyTitle`)}</p>
        <p className="mt-1 text-sm leading-relaxed text-fg-secondary">{t(`${k}money.${progress.money.key}`, progress.money.params ?? {})}</p>
        {due ? <p className="mt-1.5 text-sm font-semibold text-fg">{t(`${k}due`, { date: due })}</p> : null}
      </div>

      {progress.collabId ? (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Link href={`${basePath}/collaborations/${progress.collabId}`} className="font-medium text-accent underline underline-offset-4">
            {t(`${k}openCollab`)}
          </Link>
          <span className="text-xs text-fg-muted">{t(`${k}openCollabHint`)}</span>
        </p>
      ) : null}
    </GlassPanel>
  );
}
