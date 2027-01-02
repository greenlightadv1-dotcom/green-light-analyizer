"use client";

import Link from "next/link";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { useTranslation } from "@/components/LocaleProvider";
import { COMPANY_COMMISSION, CREATOR_COMMISSION, PLATFORM_FEE } from "@/lib/plans";
import { formatCents, splitDeal } from "@/lib/wallet/money";

/** The worked example: a $500 deal. */
const EXAMPLE = splitDeal(50_000);

const STEPS = [
  { title: "moneyPage.s1t", body: "moneyPage.s1b" },
  { title: "moneyPage.s2t", body: "moneyPage.s2b" },
  { title: "moneyPage.s3t", body: "moneyPage.s3b" },
  { title: "moneyPage.s4t", body: "moneyPage.s4b" },
  { title: "moneyPage.s5t", body: "moneyPage.s5b" },
] as const;

/**
 * "Where your money is": how a deal is paid, in plain words (the 2026-12-18
 * basics pass, after Ugly Cash's and Pool's honest money pages). Since the
 * legal review of 2026-12-26 the wallet is paused (WALLET_PAUSED), and the
 * deal contract (clauses 6.2, 7 and 15.3) sets the flow these steps describe:
 * the company pays Green Light a 10% platform fee before the deal starts, then
 * pays the creator the amount minus the creator's 5% directly. Every figure is computed from the fee
 * constants, so this page cannot drift from the fees the Terms state.
 */
export function MoneyFlowView() {
  const { t } = useTranslation();
  const params = {
    creatorFee: CREATOR_COMMISSION,
    companyFee: COMPANY_COMMISSION,
    platformFee: PLATFORM_FEE,
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-14">
      <header>
        <Link href="/" aria-label={t("moneyPage.back")} className="inline-block rounded-full focus-visible:focus-ring">
          <ThemedLogo size={36} />
        </Link>
        <h1 className="mt-7 text-3xl font-semibold tracking-tight text-fg sm:text-4xl">{t("moneyPage.title")}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-fg-muted">{t("moneyPage.lead")}</p>
      </header>

      <section className="mt-8 rounded-card border border-line bg-surface p-6 sm:p-8" aria-labelledby="fees-h">
        <h2 id="fees-h" className="text-lg font-semibold text-fg">{t("moneyPage.feesTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t("moneyPage.feesBody", params)}</p>
        <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-fg-muted">
          {t("moneyPage.exampleTitle", { amount: formatCents(EXAMPLE.amountCents) })}
        </p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {(
            [
              // The 10% platform fee goes to Green Light; the amount minus the
              // creator's 3% goes straight to the creator. Together that is
              // the amount plus the company's 4%.
              ["moneyPage.exampleCompany", EXAMPLE.platformKeepsCents],
              ["moneyPage.exampleCreator", EXAMPLE.creatorGetsCents],
              ["moneyPage.exampleKeeps", EXAMPLE.companyPaysCents],
            ] as const
          ).map(([label, cents]) => (
            <div key={label} className="rounded-control border border-line bg-surface-soft p-4">
              <dt className="text-xs text-fg-muted">{t(label)}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-fg" dir="ltr">
                {formatCents(cents)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-10" aria-labelledby="steps-h">
        <h2 id="steps-h" className="text-lg font-semibold text-fg">{t("moneyPage.stepsTitle")}</h2>
        <ol className="mt-5">
          {STEPS.map((step, i) => (
            <li key={step.title} className="relative flex gap-4 pb-7 last:pb-0">
              {/* The line that joins one step to the next. */}
              {i < STEPS.length - 1 ? <span aria-hidden className="absolute start-[15px] top-9 bottom-0 w-px bg-line" /> : null}
              <span
                aria-hidden
                className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest text-sm font-semibold text-white dark:bg-brand-green dark:text-ink"
              >
                {i + 1}
              </span>
              <div className="pt-1">
                <h3 className="font-semibold text-fg">{t(step.title)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-fg-muted">{t(step.body, params)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10 rounded-card bg-forest p-6 text-white sm:p-8" aria-labelledby="honest-h">
        <h2 id="honest-h" className="text-lg font-semibold">{t("moneyPage.honestTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/80">{t("moneyPage.honestBody")}</p>
      </section>

      <nav className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold" aria-label={t("moneyPage.title")}>
        <Link href="/terms" className="text-accent underline-offset-4 hover:underline">{t("moneyPage.termsLink")}</Link>
        <Link href="/pricing" className="text-accent underline-offset-4 hover:underline">{t("moneyPage.pricingLink")}</Link>
        <Link href="/wallet" className="text-accent underline-offset-4 hover:underline">{t("moneyPage.walletLink")}</Link>
        <Link href="/" className="text-fg-muted underline-offset-4 hover:underline">{t("moneyPage.back")}</Link>
      </nav>
    </div>
  );
}
