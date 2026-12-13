"use client";

import { motion } from "framer-motion";
import { useTranslation } from "@/components/LocaleProvider";

export const SIGNUP_STEPS = ["type", "identity", "details", "review"] as const;
export type SignupStep = (typeof SIGNUP_STEPS)[number];

/**
 * The four stages of joining, shown above every sign-up page so the person
 * always knows where they are: account type → verify it's you (Google or
 * Apple) → details (the verification steps) → review and send.
 */
export function SignupStepper({ current }: { current: SignupStep }) {
  const { t } = useTranslation();
  const at = SIGNUP_STEPS.indexOf(current);
  return (
    <nav aria-label={t("authFlow.signup.stepOf", { n: at + 1, total: SIGNUP_STEPS.length })} className="mx-auto w-full max-w-2xl">
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {SIGNUP_STEPS.map((s, i) => {
          const done = i < at;
          const now = i === at;
          return (
            <li key={s} className="flex min-w-0 flex-1 flex-col gap-2" aria-current={now ? "step" : undefined}>
              <span className="relative block h-1.5 overflow-hidden rounded-full bg-line">
                {done || now ? (
                  <motion.span
                    className="absolute inset-y-0 start-0 rounded-full bg-brand-green"
                    initial={{ width: done ? "100%" : "0%" }}
                    animate={{ width: now ? "55%" : "100%" }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  />
                ) : null}
              </span>
              <span className={`flex items-center gap-1.5 truncate text-[11px] sm:text-xs ${now ? "font-semibold text-fg" : done ? "text-accent" : "text-fg-muted"}`}>
                <span aria-hidden className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold ${done ? "bg-brand-green text-ink" : now ? "bg-forest text-white dark:bg-brand-green dark:text-ink" : "bg-surface-muted text-fg-muted"}`}>
                  {done ? "✓" : i + 1}
                </span>
                <span className="truncate">{t(`authFlow.signup.steps.${s}`)}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
