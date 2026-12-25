"use client";

import { useTranslation } from "@/components/LocaleProvider";
import { offerGauge } from "@/lib/deals/gauge";

/** One sentence and a bar instead of two bare numbers. */
export function OfferGauge({ offered, recommended }: { offered: number | null; recommended: number | null }) {
  const { t } = useTranslation();
  const g = offerGauge(offered, recommended);
  if (!g) return null;
  const tone = g.verdict === "below" ? "bg-warning" : g.verdict === "above" ? "bg-success" : "bg-brand-green";
  return (
    <div className="mt-3 rounded-control border border-fg/10 p-3">
      <p className="text-xs text-fg-muted">{t("ux.gauge.title")}</p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-fg/10" role="img" aria-label={t(`ux.gauge.${g.verdict}`, { pct: g.pct })}>
        <div className={`h-full ${tone}`} style={{ width: `${Math.min(100, (g.fill / 150) * 100)}%` }} />
      </div>
      <p className="mt-2 text-sm leading-relaxed text-fg">{t(`ux.gauge.${g.verdict}`, { pct: g.pct })}</p>
      {g.verdict === "below" && recommended !== null ? (
        <p className="mt-1 text-sm font-medium text-accent" dir="ltr">{t("ux.gauge.counter", { price: `$${Math.round(recommended).toLocaleString("en-US")}` })}</p>
      ) : null}
    </div>
  );
}
