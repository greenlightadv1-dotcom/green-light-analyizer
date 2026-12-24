"use client";

import Link from "next/link";
import { emitG } from "@/components/g/events";
import { useTranslation } from "@/components/LocaleProvider";
import { nextSteps, type NextStep } from "@/lib/ui/analyzer-next-steps";
import type { AiEvaluation } from "@/lib/types/database";

const STEP_CLASS =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-medium text-fg transition hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green";

/**
 * What to do after an analysis (v0.0.1), beside "Open a deal room": check the
 * company first when the offer looks risky, ask G how to reply, set your own
 * prices, or analyze another offer. Which steps show, and in what order, is
 * decided by lib/ui/analyzer-next-steps.ts so it can be tested without a browser.
 *
 * Nothing here sends anything: G's question is only pre-filled for the
 * creator to send, and it carries the result, never the offer text.
 */
export function NextSteps({
  risk,
  harmful,
  priceUsd,
  hasCompanyCheck,
  companyCheckId,
  onAnalyzeAnother,
  demo = false,
}: {
  risk: AiEvaluation;
  harmful: boolean;
  priceUsd: number;
  hasCompanyCheck: boolean;
  /** The element id of the company check panel on this page. */
  companyCheckId: string;
  onAnalyzeAnother: () => void;
  demo?: boolean;
}) {
  const { t } = useTranslation();
  const steps = nextSteps({ risk, harmful, hasCompanyCheck });

  const render = (step: NextStep) => {
    switch (step) {
      case "check_company":
        return (
          <button
            key={step}
            type="button"
            className={STEP_CLASS}
            onClick={() => document.getElementById(companyCheckId)?.scrollIntoView({ behavior: "smooth", block: "start" })}
          >
            {t("analyzer.next.checkCompany")}
          </button>
        );
      case "ask_g_reply":
        return (
          <button
            key={step}
            type="button"
            className={STEP_CLASS}
            onClick={() =>
              emitG({
                type: "ask",
                text: t(harmful || risk === "red" ? "analyzer.next.askGRiskyMessage" : "analyzer.next.askGReplyMessage", {
                  risk,
                  price: priceUsd.toLocaleString("en-US"),
                }),
              })
            }
          >
            {t(harmful || risk === "red" ? "analyzer.next.askGRisky" : "analyzer.next.askGReply")}
          </button>
        );
      case "set_prices":
        return (
          <Link key={step} href={demo ? "/preview/media-kit" : "/media-kit"} className={STEP_CLASS}>
            {t("analyzer.next.setPrices")}
          </Link>
        );
      case "analyze_another":
        return (
          <button key={step} type="button" className={STEP_CLASS} onClick={onAnalyzeAnother}>
            {t("analyzer.next.analyzeAnother")}
          </button>
        );
    }
  };

  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">{t("analyzer.next.title")}</p>
      <div className="mt-3 flex flex-wrap gap-2">{steps.map(render)}</div>
    </div>
  );
}
