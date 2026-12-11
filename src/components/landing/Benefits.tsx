"use client";

import { useTranslation } from "@/components/LocaleProvider";

const CREATOR = ["landing.creatorB1", "landing.creatorB2", "landing.creatorB3", "landing.creatorB4"] as const;
const COMPANY = ["landing.companyB1", "landing.companyB2", "landing.companyB3", "landing.companyB4"] as const;

function Card({ title, items, lime = false }: { title: string; items: readonly string[]; lime?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className={`${lime ? "surface-lime" : "glass-panel"} p-6 sm:p-7`}>
      <h3 className={`text-xl font-semibold ${lime ? "text-ink" : "text-fg"}`}>{title}</h3>
      <ul className="mt-5 space-y-3">
        {items.map((key) => (
          <li key={key} className="flex gap-3">
            <span
              aria-hidden
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                lime ? "bg-ink text-brand-green" : "bg-brand-green text-ink"
              }`}
            >
              ✓
            </span>
            <span className={`text-base leading-relaxed ${lime ? "text-ink/80" : "text-fg-muted"}`}>{t(key)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * "Who benefits": what a creator gets and what a company gets, side by side.
 * Every line describes something the product does today; none is a claim about
 * results, earnings or numbers of users.
 */
export function Benefits() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="benefits-title" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
      <h2 id="benefits-title" className="text-center text-2xl font-semibold text-fg sm:text-3xl">
        {t("landing.benefitsTitle")}
      </h2>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Card title={t("landing.creatorTitle")} items={CREATOR} />
        <Card title={t("landing.companyTitle")} items={COMPANY} lime />
      </div>
    </section>
  );
}
