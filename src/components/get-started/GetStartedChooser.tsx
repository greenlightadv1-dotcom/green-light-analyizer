"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useTranslation } from "@/components/LocaleProvider";
import { GSays } from "@/components/g/GSays";
import { JOURNEYS, type Journey } from "@/lib/access-requests";
import { SignupStepper } from "./SignupStepper";

const ICONS: Record<Journey, React.ReactNode> = {
  creator: <path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" />,
  company: (
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M4 20V6.5L12 3v17M12 20V9l8 3v8M2.5 20h19" />
      <path d="M7.5 9.5h1M7.5 13h1M7.5 16.5h1M15.5 14.5h1M15.5 17.5h1" strokeLinecap="round" />
    </g>
  ),
  company_representative: (
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5M16.5 4.5l2 2 3-3" />
    </g>
  ),
};

/**
 * Get Started, step 1 of 4 (2026-12-13, in the landing redesign's style):
 * G greets, the stepper shows the road ahead, and the three account types are
 * cards that lift and light up. Each leads to "Verify it's you".
 */
export function GetStartedChooser() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-5xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
      <SignupStepper current="type" />
      <div className="mt-10 flex flex-col items-center text-center">
        <GSays line={t("authFlow.signup.gChoose")} />
        <h1 className="mt-7 text-3xl font-bold tracking-tight text-fg sm:text-5xl">{t("authFlow.signup.title")}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-fg-muted sm:text-base">{t("authFlow.signup.intro")}</p>
      </div>
      <ul className="mt-10 grid gap-4 md:grid-cols-3">
        {JOURNEYS.map((j, i) => (
          <motion.li key={j} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 + i * 0.08, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
            <Link
              href={`/get-started/${j}`}
              className="glass-panel group relative flex h-full flex-col overflow-hidden p-6 transition duration-300 hover:-translate-y-1 hover:border-brand-green/60 hover:shadow-[0_26px_50px_-28px_rgba(15,59,44,0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
            >
              <span aria-hidden className="pointer-events-none absolute -end-16 -top-16 h-40 w-40 rounded-full bg-brand-green/0 blur-2xl transition duration-500 group-hover:bg-brand-green/25" />
              <span className="grid h-12 w-12 place-items-center rounded-control bg-forest text-brand-green shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition duration-300 group-hover:scale-105 group-hover:rotate-[-4deg]">
                <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6">{ICONS[j]}</svg>
              </span>
              <span className="mt-5 text-lg font-semibold text-fg">{t(`getStarted.journey.${j}.title`)}</span>
              <span className="mt-2 flex-1 text-sm leading-relaxed text-fg-muted">{t(`getStarted.journey.${j}.body`)}</span>
              <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-brand-green/12 px-4 py-2 text-sm font-semibold text-accent transition group-hover:bg-brand-green group-hover:text-ink">
                {t("authFlow.signup.pick")}
                <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1">→</span>
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>
      <p className="mt-8 text-center text-sm text-fg-muted">
        {t("getStarted.reviewNote")}{" "}
        <Link href="/login" className="font-semibold text-accent underline-offset-2 hover:underline">
          {t("getStarted.haveAccount")}
        </Link>
      </p>
    </section>
  );
}
