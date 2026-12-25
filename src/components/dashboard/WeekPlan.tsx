"use client";

import Link from "next/link";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { weekDays } from "@/lib/ui/week-plan";

export type WeekPlanItem = { plan_date: string; title: string; status: string };

/**
 * "This week's plan" from the demo, filled from the creator's own Content
 * Plan: the seven days with the planned ones lit, today outlined, and the
 * next few items by name. With nothing planned it says so and links there.
 */
export function WeekPlan({ today, items, basePath = "" }: { today: string; items: WeekPlanItem[]; basePath?: string }) {
  const { t } = useTranslation();
  const days = weekDays(today);
  const inWeek = items.filter((i) => days.includes(i.plan_date)).sort((a, b) => a.plan_date.localeCompare(b.plan_date));
  const planned = new Set(inWeek.map((i) => i.plan_date));
  const shown = inWeek.slice(0, 3);
  return (
    <GlassPanel className="p-[22px]" data-g-say="appShell.say.week">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-fg">{t("appShell.week.title")}</h2>
        <Link href={`${basePath}/content-plan`} className="text-sm font-semibold text-accent hover:underline">
          {t("appShell.week.open")}
        </Link>
      </div>
      <ol className="app-week mt-3" aria-label={t("appShell.week.title")}>
        {days.map((d, i) => (
          <li key={d} className={`app-day${planned.has(d) ? " has" : ""}${d === today ? " today" : ""}`}>
            {t(`appShell.week.days.d${i}`)}
            <b>{Number(d.slice(8, 10))}</b>
          </li>
        ))}
      </ol>
      {shown.length ? (
        <ul className="mt-3 space-y-1.5">
          {shown.map((item, i) => (
            <li key={`${item.plan_date}-${i}`}>
              <Link href={`${basePath}/content-plan/${item.plan_date}`} className="flex items-center gap-2.5 rounded-control px-2 py-1.5 transition-colors hover:bg-surface-soft">
                <span className="shrink-0 rounded-lg bg-lime-soft px-2 py-0.5 text-xs font-bold text-accent tabular-nums dark:bg-brand-green/15">
                  {t(`appShell.week.days.d${days.indexOf(item.plan_date)}`)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg" dir="auto">{item.title}</span>
                <span className="shrink-0 text-xs text-fg-muted">{t(`content.status.${item.status}`)}</span>
              </Link>
            </li>
          ))}
          {inWeek.length > shown.length ? (
            <li className="px-2 text-xs text-fg-muted">{t("appShell.week.more", { count: inWeek.length - shown.length })}</li>
          ) : null}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-fg-muted">{t("appShell.week.empty")}</p>
      )}
    </GlassPanel>
  );
}
