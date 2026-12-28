"use client";

import Link from "next/link";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import type { Reminder } from "@/lib/reminders/rules";

const SHOWN = 6;

/**
 * "Waiting for you" (v0.1.2): offers waiting for a reply and the deal's dates
 * that are close, worked out on the server (lib/reminders). Renders nothing
 * when nothing is waiting.
 */
export function RemindersPanel({ reminders, basePath = "" }: { reminders: Reminder[]; basePath?: string }) {
  const { t, locale } = useTranslation();
  if (reminders.length === 0) return null;
  const tag = locale === "ar" ? "ar-EG" : "en-GB";
  const fmt = (iso: string, withTime: boolean) =>
    new Date(iso).toLocaleString(tag, {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
      timeZone: "Africa/Cairo",
    });

  const shown = reminders.slice(0, SHOWN);
  return (
    <GlassPanel className="mb-4 p-5 sm:p-6">
      <h2 className="text-base font-semibold text-fg">{t("reminders.title")}</h2>
      <p className="mt-1 text-xs leading-relaxed text-fg-muted">{t("reminders.lead")}</p>
      <ul className="mt-3 divide-y divide-line">
        {shown.map((r, i) => {
          const title =
            r.kind === "reply_waiting" && !r.label
              ? t("reminders.kind.reply_waiting_inapp")
              : t(`reminders.kind.${r.kind}`, { label: r.label });
          const when =
            r.kind === "reply_waiting" && r.since
              ? t("reminders.when.since", { date: fmt(r.since, false) })
              : r.dueAt && (r.kind === "draft_review" || r.kind === "draft_due" || r.kind === "payment_due" || r.kind === "confirm_receipt")
                ? t(`reminders.when.${r.kind}`, { date: fmt(r.dueAt, r.kind !== "draft_due") })
                : null;
          return (
            <li key={`${r.kind}-${r.href}-${i}`} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span dir="auto" className="block text-sm font-medium [overflow-wrap:anywhere] text-fg">
                  {r.overdue ? <span className="me-2 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning">{t("reminders.overdue")}</span> : null}
                  {title}
                </span>
                {when ? <span className="mt-0.5 block text-xs text-fg-muted">{when}</span> : null}
              </span>
              <Link href={`${basePath}${r.href}`} className="shrink-0 text-sm font-medium text-accent underline underline-offset-4">
                {t("reminders.open")}
              </Link>
            </li>
          );
        })}
      </ul>
      {reminders.length > SHOWN ? <p className="mt-2 text-xs text-fg-muted">{t("reminders.more", { count: reminders.length - SHOWN })}</p> : null}
    </GlassPanel>
  );
}
