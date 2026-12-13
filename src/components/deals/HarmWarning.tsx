"use client";

import { useTranslation } from "@/components/LocaleProvider";
import type { DealHarm } from "@/lib/deals/harm";

/**
 * The plain warning at the top of a deal room when the checks that ran at
 * intake found a harmful sender (lib/deals/harm.ts). Shown on every tab, so a
 * creator on a phone reading the chat sees it too. It only advises: the deal
 * stays in the inbox and the creator decides what to do with it.
 */
export function HarmWarning({ harm }: { harm: DealHarm | null }) {
  const { t } = useTranslation();
  if (!harm) return null;
  const harmful = harm.level === "harmful";

  return (
    <div
      role={harmful ? "alert" : "status"}
      className={`mb-4 rounded-card border p-4 sm:p-5 ${harmful ? "border-danger/40 bg-danger/10" : "border-warning/40 bg-warning/10"}`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-base font-bold text-white ${harmful ? "bg-danger" : "bg-warning"}`}
        >
          !
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={`text-base font-bold sm:text-lg ${harmful ? "text-danger" : "text-warning"}`}>
            {t(harmful ? "appShell.harm.title" : "appShell.harm.cautionTitle")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-fg">
            {t(harmful ? "appShell.harm.body" : "appShell.harm.cautionBody")}
          </p>
          {harmful && harm.reasons.length ? (
            <>
              <p className="mt-3 text-[13px] font-semibold text-fg">{t("appShell.harm.reasonsTitle")}</p>
              <ul className="mt-1.5 space-y-1">
                {harm.reasons.map((r) => (
                  <li key={r} className="flex items-start gap-2 text-sm text-fg">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" aria-hidden="true" />
                    <span>{t(`appShell.harm.reasons.${r}`)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
