"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/components/LocaleProvider";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { Button } from "@/components/ui/Button";
import { monthGrid, monthKey, shiftMonth } from "@/lib/content/rules";
import { planCopy } from "@/lib/content-plan/copy";
import type { PlanItem } from "@/lib/content-plan/rules";
import { generateMonthPlanAction } from "@/app/(app)/content-plan/actions";

type Cell = Pick<PlanItem, "id" | "plan_date" | "title" | "status">;

const STATUS_DOT: Record<string, string> = {
  idea: "bg-line-strong",
  drafting: "bg-warning",
  ready: "bg-brand-green",
  published: "bg-forest",
};

/**
 * Month calendar, mobile first: seven columns of tap-sized cells, a dot per
 * item (title shown from sm up), the whole cell a link to that day's prep room.
 * Direction follows the document (`dir`), so Arabic mirrors without extra code.
 */
export function PlanCalendar({
  items,
  year,
  month,
  hasProfile,
  basePath = "/content-plan",
  demo = false,
}: {
  items: Cell[];
  year: number;
  month: number;
  hasProfile: boolean;
  basePath?: string;
  demo?: boolean;
}) {
  const { locale } = useTranslation();
  const c = planCopy(locale);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const grid = monthGrid(year, month);
  const byDay = new Map<string, Cell[]>();
  for (const it of items) byDay.set(it.plan_date, [...(byDay.get(it.plan_date) ?? []), it]);
  const today = new Date().toISOString().slice(0, 10);
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const weekdays = [1, 2, 3, 4, 5, 6, 0].map((i) => c.weekdaysShort[i]);

  const generate = () => {
    setMessage(null);
    if (demo) return;
    start(async () => {
      const res = await generateMonthPlanAction();
      if (res.ok) {
        setMessage({ kind: "ok", text: c.generatedN(res.added) });
        router.refresh();
      } else setMessage({ kind: "error", text: c.errors[res.error] });
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-fg">{c.title}</h1>
        <p className="mt-1 text-base text-fg-muted">{c.subtitle}</p>
      </div>

      {!hasProfile ? (
        <GlassPanel className="p-5">
          <h2 className="text-lg font-semibold text-fg">{c.noProfileTitle}</h2>
          <p className="mt-1 text-base text-fg-muted">{c.noProfileBody}</p>
          <Link href="/media-kit" className="mt-3 inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-sm font-semibold text-fg hover:bg-surface-hover">
            {c.noProfileLink}
          </Link>
        </GlassPanel>
      ) : (
        <GlassPanel className="space-y-3 p-5">
          <Button type="button" onClick={generate} disabled={pending} fullWidth className="sm:w-auto">
            {pending ? c.generating : c.generateMonth}
          </Button>
          <p className="text-sm text-fg-muted">
            {c.aiNote}{" "}
            <Link href="/privacy" className="font-semibold text-accent underline">
              {c.policyLink}
            </Link>
          </p>
        </GlassPanel>
      )}

      {message ? (
        <p role="status" className={`rounded-control px-4 py-3 text-sm ${message.kind === "ok" ? "bg-surface-muted text-fg" : "bg-danger/10 text-danger"}`}>
          {message.text}
        </p>
      ) : null}

      <GlassPanel className="p-3 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link href={`${basePath}?month=${monthKey(prev.year, prev.month)}`} className="inline-flex h-11 items-center rounded-full border border-line-strong px-4 text-sm font-semibold text-fg" aria-label={c.prev}>
            <span aria-hidden="true" className="rtl:rotate-180">‹</span>
          </Link>
          <h2 className="text-lg font-semibold text-fg">
            {c.months[month - 1]} {year}
          </h2>
          <Link href={`${basePath}?month=${monthKey(next.year, next.month)}`} className="inline-flex h-11 items-center rounded-full border border-line-strong px-4 text-sm font-semibold text-fg" aria-label={c.next}>
            <span aria-hidden="true" className="rtl:rotate-180">›</span>
          </Link>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-fg-muted sm:text-sm">
          {weekdays.map((w) => (
            <div key={w} className="py-1">{w}</div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {grid.flat().map((day, i) => {
            if (!day) return <div key={`e${i}`} className="min-h-14 sm:min-h-24" />;
            const list = byDay.get(day) ?? [];
            const isToday = day === today;
            return (
              <Link
                key={day}
                href={`${basePath}/${day}`}
                className={`flex min-h-14 flex-col rounded-control border p-1 text-start sm:min-h-24 sm:p-2 ${isToday ? "border-brand-green" : "border-line"} hover:bg-surface-hover`}
              >
                <span className={`text-sm ${isToday ? "font-bold text-accent" : "text-fg"}`}>{Number(day.slice(8))}</span>
                <span className="mt-1 flex flex-wrap gap-1 sm:hidden">
                  {list.slice(0, 3).map((it) => (
                    <span key={it.id} className={`h-2 w-2 rounded-full ${STATUS_DOT[it.status] ?? "bg-line-strong"}`} />
                  ))}
                </span>
                <span className="mt-1 hidden space-y-1 sm:block">
                  {list.slice(0, 2).map((it) => (
                    <span key={it.id} className="flex items-center gap-1 text-xs text-fg">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[it.status] ?? "bg-line-strong"}`} />
                      <span dir="auto" className="truncate">{it.title || "—"}</span>
                    </span>
                  ))}
                  {list.length > 2 ? <span className="text-xs text-fg-muted">{c.moreItems(list.length - 2)}</span> : null}
                </span>
              </Link>
            );
          })}
        </div>
      </GlassPanel>
    </div>
  );
}
