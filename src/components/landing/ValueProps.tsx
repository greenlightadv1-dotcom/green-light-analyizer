"use client";

import { useTranslation } from "@/components/LocaleProvider";

const VALUE_PROPS = [
  { titleKey: "landing.valueProp1Title", bodyKey: "landing.valueProp1Body" },
  { titleKey: "landing.valueProp2Title", bodyKey: "landing.valueProp2Body" },
  { titleKey: "landing.valueProp3Title", bodyKey: "landing.valueProp3Body" },
];

/**
 * The three real value propositions (CLAUDE.md §1), as cards; the middle one
 * is the lime highlight. No 01/02/03 numerals: the hero's steps are already
 * numbered, and these are not a sequence.
 */
export function ValueProps() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
      <div className="grid gap-4 md:grid-cols-3">
        {VALUE_PROPS.map((prop, i) => {
          const lime = i === 1;
          return (
            <div key={prop.titleKey} className={`${lime ? "surface-lime" : "glass-panel"} p-7`}>
              <h3 className={`text-xl font-semibold ${lime ? "text-ink" : "text-fg"}`}>{t(prop.titleKey)}</h3>
              <p className={`mt-3 text-base leading-relaxed ${lime ? "text-ink/75" : "text-fg-muted"}`}>
                {t(prop.bodyKey)}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
