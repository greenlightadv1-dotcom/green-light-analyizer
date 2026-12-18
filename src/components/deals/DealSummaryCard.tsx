"use client";

import { useEffect, useId, useState } from "react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { StatusBadge } from "@/components/deals/StatusBadge";
import { useTranslation } from "@/components/LocaleProvider";
import { counterZone, needleAngle, offerGauge } from "@/lib/deals/gauge";
import { normalizeSecurityCheck } from "@/lib/deals/intel-shape";
import { signalFacts } from "@/lib/ui/week-plan";
import type { DealChat } from "@/lib/deals/queries";
import type { AiEvaluation } from "@/lib/types/database";

const SIG_CLASS: Record<AiEvaluation, string> = { green: "g", yellow: "y", red: "r" };
const SIG_LABEL: Record<AiEvaluation, string> = {
  green: "badges.greenLight",
  yellow: "badges.proceedWithCare",
  red: "badges.highRisk",
};

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** A point on the dial's circle, `deg` measured from straight up. */
function pt(deg: number) {
  const r = (deg * Math.PI) / 180;
  return `${(100 + 80 * Math.sin(r)).toFixed(2)} ${(100 - 80 * Math.cos(r)).toFixed(2)}`;
}
const arc = (from: number, to: number) => `M ${pt(from)} A 80 80 0 0 1 ${pt(to)}`;

/** The Co-Pilot's own colours on the dial: red well under, yellow close, green at or above fair. */
function Dial({ offered, recommended }: { offered: number; recommended: number }) {
  const target = needleAngle(offered, recommended);
  // Start at the left and swing to the reading once on screen, as on the demo.
  const [angle, setAngle] = useState(-90);
  useEffect(() => {
    const id = requestAnimationFrame(() => setAngle(target));
    return () => cancelAnimationFrame(id);
  }, [target]);
  return (
    <svg viewBox="0 0 200 112" aria-hidden="true">
      <path className="seg" d={arc(-90, -47)} stroke="#E5484D" />
      <path className="seg" d={arc(-43, -11)} stroke="#EAB308" />
      <path className="seg" d={arc(-7, 90)} stroke="#62E823" />
      <g className="needle" style={{ transform: `rotate(${angle}deg)` }}>
        <line x1="100" y1="100" x2="100" y2="34" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </g>
      <circle cx="100" cy="100" r="8" fill="currentColor" />
    </svg>
  );
}

/**
 * The deal room's summary, as in the approved demo: who sent it and the
 * Co-Pilot's signal, a dial of the offer against the fair price, the two
 * prices side by side, and one sentence of advice. Only the deal's own
 * figures; with no recommended price the dial is left out rather than faked.
 */
export function DealSummaryCard({ chat, harmful = false }: { chat: DealChat; harmful?: boolean }) {
  const { t } = useTranslation();
  const offered = chat.offered_amount === null ? null : Number(chat.offered_amount);
  const recommended = chat.recommended_price_usd === null ? null : Number(chat.recommended_price_usd);
  const g = offerGauge(offered, recommended);
  const max = g && offered && recommended ? Math.max(offered, recommended) * 1.12 : 1;
  const risk = chat.ai_evaluation;

  return (
    <GlassPanel className="p-5 sm:p-[22px]">
      <p className="text-[13px] font-semibold text-accent">{t("appShell.room.analysis")}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-2xl font-bold tracking-tight text-fg [overflow-wrap:anywhere] sm:text-[28px]" dir="ltr">
          {chat.sender_email}
        </h1>
        {risk ? (
          <span className={`app-sig ${SIG_CLASS[risk]}`}>
            <span className="dot" aria-hidden="true" />
            {t(SIG_LABEL[risk])}
          </span>
        ) : (
          <span className="app-sig bg-surface-soft text-fg-muted">{t("badges.notEvaluated")}</span>
        )}
      </div>

      {g && offered !== null && recommended !== null ? (
        <>
          <div className="mt-4 grid items-center gap-5 sm:grid-cols-[minmax(0,220px)_1fr]">
            <div className="app-gauge relative mx-auto w-full max-w-[220px] text-fg">
              <Dial offered={offered} recommended={recommended} />
              <p className="-mt-1 text-center">
                <b className="text-2xl font-bold tabular-nums" dir="ltr">{Math.round((offered / recommended) * 100)}%</b>
                <span className="block text-[13px] text-fg-muted">{t("appShell.room.ofFair")}</span>
              </p>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-[13px] text-fg-muted">{t("appShell.room.recommended")}</p>
                <p className="text-3xl font-bold tracking-tight text-fg tabular-nums" dir="ltr">{usd(recommended)}</p>
              </div>
              <div className="space-y-2.5 text-sm">
                <div>
                  <div className="mb-1 flex justify-between gap-3">
                    <span className="text-fg-muted">{t("appShell.room.offered")}</span>
                    <span className="font-semibold text-fg tabular-nums" dir="ltr">{usd(offered)}</span>
                  </div>
                  <div className="app-bar"><i style={{ width: `${(offered / max) * 100}%`, background: g.verdict === "below" ? "#EAB308" : "#62E823" }} /></div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between gap-3">
                    <span className="text-fg-muted">{t("appShell.room.fair")}</span>
                    <span className="font-semibold text-fg tabular-nums" dir="ltr">{usd(recommended)}</span>
                  </div>
                  <div className="app-bar"><i style={{ width: `${(recommended / max) * 100}%`, background: "var(--color-forest)" }} /></div>
                </div>
              </div>
            </div>
          </div>
          {harmful ? (
            // A harmful sender gets no "counter at…" advice: the warning above says not to deal.
            <p className="mt-4 rounded-control border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
              {t("appShell.harm.negotiationOff")}
            </p>
          ) : (
            <div className="app-advice mt-4">
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-forest dark:bg-brand-green" aria-hidden="true" />
              <p>
                {t(`ux.gauge.${g.verdict}`, { pct: g.pct })}
                {g.verdict === "below" ? (
                  <span className="block font-semibold text-fg">{t("ux.gauge.counter", { price: usd(recommended) })}</span>
                ) : null}
              </p>
            </div>
          )}
        </>
      ) : (
        <p className="mt-4 rounded-control bg-surface-soft px-4 py-3 text-sm text-fg-muted">
          {offered !== null ? <span className="me-1 font-semibold text-fg" dir="ltr">{usd(offered)}</span> : null}
          {t("appShell.room.noPrice")}
        </p>
      )}

      <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-[13px] text-fg-muted">{t("inbox.deliverable")}</dt>
          <dd className="mt-0.5 font-medium text-fg">
            {chat.sponsorship_type ? t(`authPages.offer.types.${chat.sponsorship_type}`) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-fg-muted">{t("inbox.targetingLabel")}</dt>
          <dd className="mt-0.5 font-medium text-fg">{chat.target_countries?.join(", ") || "—"}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-fg-muted">{t("inbox.status")}</dt>
          <dd className="mt-1"><StatusBadge status={chat.deal_status} /></dd>
        </div>
      </dl>
    </GlassPanel>
  );
}

/**
 * "Why this signal" from the demo: the facts behind the Co-Pilot's colour,
 * each one taken from a check that ran or something the sponsor stated.
 */
export function WhySignalCard({ chat }: { chat: DealChat }) {
  const { t } = useTranslation();
  const security = normalizeSecurityCheck(chat.security_check);
  // Domain age at the time the offer arrived, so it never shifts between renders.
  const at = chat.created_at ? Date.parse(chat.created_at) : NaN;
  const facts = signalFacts(chat, security, Number.isFinite(at) ? at : 0);
  if (!facts.length) return null;
  return (
    <GlassPanel className="p-5 sm:p-[22px]" data-g-say="appShell.say.why">
      <h2 className="text-xl font-bold text-fg">{t("appShell.why.title")}</h2>
      <ul className="mt-3 space-y-2.5">
        {facts.map((f) => (
          <li key={f.key} className="flex items-center gap-3 text-[15px] text-fg">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${f.ok ? "bg-lime-soft text-accent dark:bg-brand-green/15" : "bg-warning/15 text-warning"}`}
              aria-hidden="true"
            >
              {f.ok ? "✓" : "!"}
            </span>
            <span className="min-w-0 flex-1">{t(`appShell.why.${f.key}`, f.vars)}</span>
            {f.checked && f.ok ? <span className="app-sig g !h-6 !text-xs">{t("appShell.why.checked")}</span> : null}
          </li>
        ))}
      </ul>
    </GlassPanel>
  );
}

/**
 * The suggested reply from the demo, at the end of the chat: a counter at the
 * fair price, a slider to change it, and a button that puts it in the reply
 * box. It writes nothing and sends nothing; the creator still sends it.
 */
export function CounterDraft({ chatId, recommended }: { chatId: string; recommended: number }) {
  const { t } = useTranslation();
  const id = useId();
  const step = recommended >= 5000 ? 50 : 10;
  const min = Math.max(step, Math.round((recommended * 0.5) / step) * step);
  const max = Math.round((recommended * 1.6) / step) * step;
  const [price, setPrice] = useState(() => Math.round(recommended / step) * step);
  const zone = counterZone(price, recommended);
  const pos = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  const text = t("appShell.room.counterText", { price: usd(price) });
  // Show the amount in its own left-to-right box so "$2,200" keeps its order inside Arabic text;
  // the plain text is what goes to the composer.
  const [before, after = ""] = t("appShell.room.counterText", { price: "\u0000" }).split("\u0000");

  return (
    <div className="app-draft" data-g-say="appShell.say.draft">
      <p className="text-[13px] font-semibold text-accent">{t("appShell.draft.title")}</p>
      <p className="text-[15px] leading-relaxed text-fg">
        {before}
        <bdi dir="ltr">{usd(price)}</bdi>
        {after}
      </p>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold text-fg">{t("appShell.room.counterTitle")}</label>
        <span className="text-lg font-bold text-fg tabular-nums" dir="ltr">{usd(price)}</span>
      </div>
      <div dir="ltr">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
          className="w-full accent-[var(--color-forest)] dark:accent-[var(--color-brand-green)]"
        />
        <div className="app-range mt-1" aria-hidden="true">
          <span className="fair" style={{ left: pos(recommended * 0.9), width: `calc(${pos(recommended * 1.1)} - ${pos(recommended * 0.9)})` }} />
        </div>
      </div>
      <p className={`text-sm font-semibold ${zone === "below" ? "text-warning" : "text-success"}`}>
        {t(zone === "below" ? "appShell.room.zoneBelow" : zone === "fair" ? "appShell.room.zoneFair" : "appShell.room.zoneAbove")}
      </p>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("gl:compose", { detail: { chatId, text } }))}
        className="inline-flex h-11 items-center justify-center rounded-full bg-forest px-5 text-[15px] font-semibold text-white transition hover:brightness-110 focus-visible:focus-ring dark:bg-brand-green dark:text-ink"
      >
        {t("appShell.draft.use")}
      </button>
    </div>
  );
}
