"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { ConsentCheckbox } from "@/components/legal/ConsentCheckbox";
import { useTranslation } from "@/components/LocaleProvider";
import { ProviderButtons } from "@/components/auth/ProviderButtons";
import { GSays } from "@/components/g/GSays";
import { Alert } from "@/components/ui/Alert";
import type { Journey } from "@/lib/access-requests";
import type { FederatedError, FederatedProvider } from "@/lib/auth/federated-core";
import { ApplicationForm } from "./ApplicationForm";
import { SignupStepper } from "./SignupStepper";

/**
 * Get Started, step 2 of 4: "Verify it's you" with Google or Apple (owner
 * request, 2026-12-13). The provider proves the email, the account is
 * created pending review, and the details continue on /verification, one
 * page per step. Until a provider is switched on (AUTH_PROVIDERS), the
 * original email-and-password form stays, so sign-up never breaks.
 */
export function JourneyPage({ journey, providers, error }: { journey: Journey; providers: FederatedProvider[]; error: FederatedError | null }) {
  const { t } = useTranslation();
  const federated = providers.length > 0;
  // The Terms and Privacy box (2026-12-23): Google / Apple wait until it is ticked.
  const [agreed, setAgreed] = useState(false);
  return (
    <section className="mx-auto max-w-5xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
      <SignupStepper current={federated ? "identity" : "type"} />
      <motion.div
        initial={{ opacity: 0, x: 28 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="mt-10 grid gap-5 lg:grid-cols-[1fr_1.1fr]"
      >
        <aside className="auth-panel surface-forest relative hidden flex-col justify-between overflow-hidden p-8 lg:flex">
          <span aria-hidden className="auth-panel-light" />
          <div className="relative">
            <p className="text-xs font-semibold tracking-wide text-brand-green uppercase">{t(`getStarted.journey.${journey}.title`)}</p>
            <h2 className="mt-3 text-3xl leading-tight font-bold text-white">{t("authFlow.signup.whatNext")}</h2>
            <ol className="mt-6 space-y-3.5 text-[15px] text-white/80">
              {(["next1", "next2", "next3"] as const).map((k, i) => (
                <li key={k} className="flex gap-3">
                  <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-green/20 text-xs font-bold text-brand-green">{i + 1}</span>
                  {t(`authFlow.signup.${k}`)}
                </li>
              ))}
            </ol>
          </div>
          <div className="relative mt-10">
            <GSays line={t(federated ? "authFlow.signup.gIdentity" : "authFlow.signup.gChoose")} tone="forest" size={60} />
          </div>
        </aside>

        <div className="glass-panel p-6 sm:p-8">
          <Link href="/get-started" className="inline-flex items-center gap-1 text-xs text-fg-muted underline-offset-2 hover:underline">
            <span aria-hidden className="rtl:-scale-x-100">←</span> {t("authFlow.signup.changeType")}
          </Link>
          <div className="mt-5 lg:hidden">
            <GSays line={t(federated ? "authFlow.signup.gIdentity" : "authFlow.signup.gChoose")} size={44} />
          </div>
          {federated ? (
            <>
              <h1 className="mt-6 text-2xl font-bold tracking-tight text-fg sm:text-3xl">{t("authFlow.signup.identityTitle")}</h1>
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t("authFlow.signup.identityBody")}</p>
              {error && error !== "consent" ? (
                <div className="mt-5">
                  <Alert>{t(`authFlow.errors.${error}`)}</Alert>
                </div>
              ) : null}
              <div className="mt-7 space-y-4">
                <ConsentCheckbox checked={agreed} onChange={setAgreed} error={error === "consent" && !agreed ? t("consent.required") : null} />
                <ProviderButtons providers={providers} intent="signup" journey={journey} consent={agreed} describedBy="provider-consent-hint" />
                {!agreed ? (
                  <p id="provider-consent-hint" className="text-center text-xs text-fg-muted">
                    {t("consent.providerHint")}
                  </p>
                ) : null}
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-fg-muted">
                <svg aria-hidden viewBox="0 0 24 24" className="mt-px h-4 w-4 shrink-0 fill-none stroke-current" strokeWidth="1.8">
                  <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
                  <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
                </svg>
                {t("authFlow.providerNote")}
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-6 text-2xl font-bold tracking-tight text-fg sm:text-3xl">{t(`getStarted.journey.${journey}.title`)}</h1>
              <p className="mt-2 mb-6 text-sm leading-relaxed text-fg-muted">{t(`getStarted.journey.${journey}.formIntro`)}</p>
              <ApplicationForm journey={journey} />
            </>
          )}
          <p className="mt-6 border-t border-line pt-5 text-center text-sm text-fg-muted">
            {t("authFlow.signup.haveAccount")}{" "}
            <Link href="/login" className="font-semibold text-accent underline-offset-2 hover:underline">{t("authFlow.signup.signIn")}</Link>
          </p>
        </div>
      </motion.div>
    </section>
  );
}
