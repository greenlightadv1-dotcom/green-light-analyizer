"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { Button } from "@/components/ui/Button";
import { GSays } from "@/components/g/GSays";
import { ViewsChart } from "@/components/g-room/ViewsChart";
import { useTranslation } from "@/components/LocaleProvider";
import { ROOM_COPY, platformName, roomLang } from "@/lib/g-room/copy";
import { formatCount, lessonText } from "@/lib/g-room/lessons";
import type { RoomData, RoomLesson } from "@/lib/g-room/server";
import { tryLessonInPlan } from "@/app/(app)/g-room/actions";

/**
 * The G room (CLAUDE.md §54), top to bottom as agreed with the owner:
 * G's wake line, the platform row, the latest video against the usual range,
 * G explaining the gap, three numbers per platform, best and weakest video,
 * the lesson of the week, the idea from today's news, and whether past
 * lessons helped. Presentation only; RoomData comes from lib/g-room/server.ts.
 */
export function GRoomView({ data }: { data: RoomData }) {
  const { locale } = useTranslation();
  const ar = roomLang(locale) === "ar";
  const c = ROOM_COPY[roomLang(locale)];
  const fmt = (n: number) => formatCount(n, ar);
  const chart = data.chart;
  const cmp = chart?.comparison ?? null;

  return (
    <>
      <SectionHeader title={c.title} description={c.description} />

      {/* 1. G wakes you up */}
      <GlassPanel className="mb-4 flex flex-wrap items-end justify-between gap-4 p-5">
        <GSays line={c.wake(data.wake)} state={data.wake.kind === "below" || data.wake.kind === "quiet" ? "thinking" : "happy"} />
        {data.wake.kind === "connect" ? (
          <Link href="/media-kit" className="text-sm font-semibold text-accent underline underline-offset-2">{c.connect}</Link>
        ) : data.lesson ? (
          <a href="#lesson" className="text-sm font-semibold text-accent underline underline-offset-2">{c.wakeCta}</a>
        ) : null}
      </GlassPanel>

      {/* 2. Platforms */}
      <section aria-label={c.platformsTitle} className="mb-4 flex flex-wrap gap-2">
        {data.platforms.map((p) =>
          p.connected ? (
            <span key={p.platform} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-fg">
              <span className="h-2 w-2 rounded-full bg-brand-green" aria-hidden /> {platformName(p.platform)}
              <span className="sr-only">{c.connected}</span>
            </span>
          ) : (
            <Link key={p.platform} href="/media-kit" className="inline-flex items-center gap-2 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-sm text-fg-subtle hover:bg-surface-hover">
              <span className="h-2 w-2 rounded-full bg-fg-subtle/50" aria-hidden /> {platformName(p.platform)} · {c.connect}
            </Link>
          ),
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* 3. Latest video against the usual range */}
        <GlassPanel className="p-5 lg:col-span-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">{c.chartTitle}</p>
          {chart ? (
            <>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-sm text-fg-muted">
                    {c.views} · {platformName(chart.platform)}
                    {chart.kind ? ` · ${c.kind[chart.kind] ?? ""}` : ""}
                  </p>
                  <p className="text-3xl font-semibold tabular-nums text-fg">{fmt(chart.views[chart.views.length - 1] ?? 0)}</p>
                  {cmp ? (
                    <p className={`mt-0.5 text-sm font-medium ${cmp.views >= cmp.mid ? "text-success" : "text-danger"}`}>
                      {cmp.views >= cmp.mid ? "▲" : "▼"} {c.vsUsual(fmt(Math.abs(cmp.views - cmp.mid)), cmp.views >= cmp.mid)} · {c.afterDays(cmp.day + 1)}
                    </p>
                  ) : null}
                </div>
                {chart.title ? <p className="max-w-xs truncate text-sm text-fg-secondary" dir="auto" title={chart.title}>{chart.title}</p> : null}
              </div>
              <div className="mt-3">
                <ViewsChart views={chart.views} band={chart.band} labels={{ usual: c.usual, thisVideo: c.thisVideo, day: c.day }} format={fmt} />
              </div>
              {cmp ? (
                <p className="mt-2 text-xs text-fg-muted">
                  {c.usualRange(fmt(cmp.low), fmt(cmp.high))} · {c.basedOn(cmp.n)}
                </p>
              ) : data.chartNote ? (
                <p className="mt-2 text-sm text-fg-muted">{c.chartNote[data.chartNote]}</p>
              ) : null}
            </>
          ) : (
            <p className="mt-3 text-sm text-fg-muted">{c.chartNote[data.chartNote ?? "connect"]}</p>
          )}
        </GlassPanel>

        {/* 4. G explains the gap */}
        <GlassPanel className="p-5 lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">{c.explainTitle}</p>
          {chart && chart.facts.length ? (
            <ul className="mt-3 space-y-2.5">
              {chart.facts.map((f, i) => (
                <li key={i} className="flex gap-2 text-sm leading-relaxed text-fg">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                  <span>{c.fact(f)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-fg-muted">{c.noFacts}</p>
          )}
          {data.lesson ? (
            <a href="#lesson" className="mt-4 inline-block text-sm font-semibold text-accent underline underline-offset-2">
              {c.lessonTitle}: {lessonText(data.lesson.key, data.lesson.reason, ar).title}
            </a>
          ) : null}
        </GlassPanel>
      </div>

      {/* 5. Three numbers per platform */}
      <section className="mt-4">
        <h2 className="mb-2 text-sm font-semibold text-fg">{c.numbersTitle}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.platforms
            .filter((p) => p.connected)
            .map((p) => (
              <GlassPanel key={p.platform} className="p-4">
                <p className="text-sm font-semibold text-fg">{platformName(p.platform)}</p>
                <dl className="mt-2 space-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-fg-muted">{c.followers}</dt>
                    <dd className="font-semibold tabular-nums text-fg">{p.followers !== null ? fmt(p.followers) : "—"}</dd>
                    <dd className={`text-xs ${p.growth && p.growth.delta < 0 ? "text-danger" : "text-fg-muted"}`}>
                      {p.growth ? c.growth(fmt(Math.abs(p.growth.delta)) + (p.growth.pct !== null ? ` (${Math.abs(p.growth.pct)}%)` : ""), p.growth.days, p.growth.delta >= 0) : c.noGrowth}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-fg-muted">{c.medianViews}</dt>
                    <dd className="font-semibold tabular-nums text-fg">{p.medianViews !== null ? fmt(p.medianViews) : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-fg-muted">{c.bestTime}</dt>
                    <dd className="font-semibold text-fg">{p.slot ? c.bestTimeValue(p.slot.weekday, p.slot.hour) : c.noBestTime}</dd>
                    {p.slot ? <dd className="text-xs text-fg-muted">{c.cairoTime}</dd> : null}
                  </div>
                </dl>
              </GlassPanel>
            ))}
        </div>
      </section>

      {/* 6. Best and weakest */}
      {data.standouts ? (
        <GlassPanel className="mt-4 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">
            {c.standoutsTitle} · {platformName(data.standouts.platform)}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(
              [
                ["best", data.standouts.best, data.standouts.bestPct],
                ["worst", data.standouts.worst, data.standouts.worstPct],
              ] as const
            ).map(([k, s, pct]) => (
              <div key={k} className="rounded-2xl border border-line p-3">
                <p className={`text-xs font-semibold ${k === "best" ? "text-success" : "text-danger"}`}>{k === "best" ? c.best : c.worst}</p>
                <p className="mt-1 line-clamp-2 text-sm font-medium text-fg" dir="auto">{s.upload.title ?? "—"}</p>
                <p className="mt-1 text-sm tabular-nums text-fg">{fmt(s.upload.views ?? 0)} · {c.ratio(s.ratio)}</p>
                {pct !== null ? <p className="text-xs text-fg-muted">{c.pct(pct)}</p> : null}
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-fg-secondary">{c.standoutLine(data.standouts.bestPct, data.standouts.worstPct)}</p>
        </GlassPanel>
      ) : null}

      {/* 7. Lesson of the week */}
      <div id="lesson" className="mt-4 scroll-mt-24">
        {data.lesson ? <LessonCard lesson={data.lesson} ar={ar} /> : (
          <GlassPanel className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">{c.lessonTitle}</p>
            <p className="mt-2 text-sm text-fg-muted">{c.noLesson}</p>
          </GlassPanel>
        )}
      </div>

      {/* 8. An idea from today's news */}
      <GlassPanel className="mt-4 flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">{c.newsTitle}</p>
          <p className="mt-1 text-sm text-fg-secondary">{c.newsBody}</p>
        </div>
        <Link href="/content-plan" className="text-sm font-semibold text-accent underline underline-offset-2">{c.newsCta}</Link>
      </GlassPanel>

      {/* 9. Did it help? */}
      <GlassPanel className="mt-4 p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">{c.historyTitle}</p>
        {data.history.length || data.lesson ? (
          <ul className="mt-3 divide-y divide-line">
            {[...(data.lesson ? [data.lesson] : []), ...data.history].slice(0, 4).map((l) => (
              <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-sm">
                <span className="font-medium text-fg">
                  {lessonText(l.key, l.reason, ar).title} · {platformName(l.platform)}
                </span>
                <span className={l.outcome.status === "better" ? "text-success" : l.outcome.status === "worse" ? "text-danger" : "text-fg-muted"}>{c.outcome(l.outcome)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-fg-muted">{c.noHistory}</p>
        )}
      </GlassPanel>

      <p className="mt-4 text-xs text-fg-muted">{c.source}</p>
    </>
  );
}

function LessonCard({ lesson, ar }: { lesson: RoomLesson; ar: boolean }) {
  const c = ROOM_COPY[ar ? "ar" : "en"];
  const t = lessonText(lesson.key, lesson.reason, ar);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [tried, setTried] = useState(Boolean(lesson.triedAt));
  const df = new Intl.DateTimeFormat(ar ? "ar-EG" : "en", { day: "numeric", month: "short" });

  const tryIt = () =>
    start(async () => {
      const r = await tryLessonInPlan(lesson.id);
      if (r.ok) {
        setTried(true);
        setMessage({ text: c.added(df.format(new Date(`${r.planDate}T12:00:00Z`))), ok: true });
        router.refresh();
      } else {
        if (r.reason === "already") setTried(true);
        setMessage({ text: c.errors[r.reason], ok: false });
      }
    });

  return (
    <GlassPanel className="p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-accent">
        {c.lessonTitle} · {platformName(lesson.platform)}
      </p>
      <h2 className="mt-2 text-xl font-semibold text-fg">{t.title}</h2>
      <p className="mt-1 text-xs font-semibold text-fg-muted">{c.lessonWhy}</p>
      <p className="mt-0.5 text-sm text-fg-secondary">{t.why}</p>
      <p className="mt-3 text-xs font-semibold text-fg-muted">{c.steps}</p>
      <ol className="mt-1 list-decimal space-y-1.5 ps-5 text-sm text-fg">
        {t.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      {lesson.example?.title ? (
        <div className="mt-3 rounded-2xl border border-line bg-surface-hover/40 p-3">
          <p className="text-xs text-fg-muted">{c.example}</p>
          <p className="mt-0.5 text-sm text-fg" dir="auto">{c.exampleLine(lesson.example.title, formatCount(lesson.example.views ?? 0, ar))}</p>
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button fullWidth={false} disabled={pending || tried} onClick={tryIt}>
          {tried ? c.tried : pending ? c.trying : c.tryIt}
        </Button>
        {message ? (
          <p className={`text-sm ${message.ok ? "text-success" : "text-danger"}`} role="status">
            {message.text}
          </p>
        ) : null}
      </div>
    </GlassPanel>
  );
}
