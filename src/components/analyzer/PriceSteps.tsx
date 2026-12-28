"use client";

import { useTranslation } from "@/components/LocaleProvider";
import { useTaxonomy } from "@/components/TaxonomyProvider";
import { PLATFORM_LABELS } from "@/lib/media-kit/platforms";
import type { PriceStep } from "@/lib/ai/price-steps";
import type { Platform } from "@/lib/types/database";

/**
 * "How G got this price" (v0.1.2): the steps from lib/ai/price-steps.ts,
 * built on the server, drawn as a folded list under the price. Each line says
 * what the input was and which way it moved the price; the market table's
 * rates and weights are never sent to the browser.
 */
export function PriceSteps({ steps, open = false, changed = false }: { steps: PriceStep[]; open?: boolean; changed?: boolean }) {
  const { t } = useTranslation();
  const { label } = useTaxonomy();
  if (steps.length === 0) return null;
  const params = (s: PriceStep) => {
    const p: Record<string, string | number> = { ...(s.params ?? {}) };
    if (typeof p.platform === "string") p.platform = PLATFORM_LABELS[p.platform as Platform] ?? p.platform;
    if (typeof p.type === "string" && p.type) p.type = t(`authPages.offer.types.${p.type}`);
    if (typeof p.niche === "string") p.niche = p.niche ? label(p.niche) : "—";
    return p;
  };
  const mark = (e: PriceStep["effect"]) =>
    e === "up" ? { sign: "↑", cls: "text-success" } : e === "down" ? { sign: "↓", cls: "text-warning" } : e === "same" ? { sign: "=", cls: "text-fg-muted" } : { sign: "•", cls: "text-fg-muted" };

  return (
    <details open={open} className="group rounded-control border border-line bg-surface-soft p-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">
        {t("priceSteps.title")}
        <span aria-hidden className="text-fg-muted transition-transform group-open:rotate-90 rtl:-scale-x-100">›</span>
      </summary>
      <p className="mt-1 text-xs text-fg-muted">{t("priceSteps.lead")}</p>
      {changed ? <p className="mt-1 text-xs text-warning">{t("priceSteps.changed")}</p> : null}
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => {
          const m = mark(s.effect);
          const effect = t(`priceSteps.effect.${s.effect}`);
          return (
            <li key={`${s.key}-${i}`} className={`flex gap-2 text-sm leading-relaxed ${s.key.startsWith("result") ? "font-semibold text-fg" : "text-fg-secondary"}`}>
              <span aria-hidden className={`w-4 shrink-0 text-center font-bold ${m.cls}`}>{m.sign}</span>
              <span>
                {t(`priceSteps.step.${s.key}`, params(s))}
                {effect ? <span className={`ms-1.5 text-xs font-medium ${m.cls}`}>({effect})</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
