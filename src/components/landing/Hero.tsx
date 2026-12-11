"use client";

import { CtaLink } from "@/components/landing/CtaLink";
import { useTranslation } from "@/components/LocaleProvider";

/**
 * Hero: one headline, one sentence, two buttons. How a deal moves is shown right
 * below by ProductStory, so the hero no longer carries its own steps card.
 */
export function Hero() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto max-w-3xl px-4 pt-14 pb-12 text-center sm:px-6 sm:pt-20 sm:pb-16">
      <p className="text-sm font-medium text-fg-secondary">{t("landing.badge")}</p>

      {/* Arabic needs 1.3–1.4: the Latin 1.04 clips dots and vowel marks. */}
      <h1 className="mt-4 text-5xl leading-[1.04] font-semibold text-fg sm:text-6xl rtl:leading-[1.35]">
        {t("landing.headline")}
      </h1>

      <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-fg-muted">{t("landing.subheadline")}</p>

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <CtaLink href="/get-started" variant="primary" className="h-12 px-7 text-base sm:w-auto">
          {t("landing.ctaRequestAccess")}
        </CtaLink>
        <CtaLink href="/login" variant="outline" className="h-12 px-7 text-base sm:w-auto">
          {t("landing.ctaSignIn")}
        </CtaLink>
      </div>
      <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-fg-muted">{t("landing.noSignupNote")}</p>
    </section>
  );
}
