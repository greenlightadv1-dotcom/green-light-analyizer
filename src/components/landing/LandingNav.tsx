"use client";

import Link from "next/link";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { CtaLink } from "@/components/landing/CtaLink";
import { useTranslation } from "@/components/LocaleProvider";

/**
 * Floating pill nav, inset from the viewport edges and sticky. Colours come
 * from the semantic tokens, so it themes with the rest of the site.
 */
export function LandingNav() {
  const { t } = useTranslation();

  return (
    <div className="sticky top-4 z-40 mx-auto w-full max-w-6xl px-4 sm:px-6">
      <nav className="glass-panel-solid flex items-center justify-between gap-3 rounded-full py-2 ps-5 pe-2">
        <Link href="/" aria-label="Green Light home" className="flex items-center gap-2 rounded-full focus-visible:focus-ring">
          <ThemedLogo size={30} />
          {/* The product name in text, next to the mark: Google's OAuth
              branding review checks that the consent screen's app name
              appears on the home page. */}
          {/* Below 440px it stays in the page for screen readers and crawlers
              but takes no room, so the phone row fits Sign in. */}
          <span className="whitespace-nowrap text-base font-semibold tracking-tight text-fg max-[439px]:sr-only" dir="ltr">Green Light</span>
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-3">
          <LanguageMenu />
          <ThemeMenu />
          {/* A wrapper hides it: the button's own inline-flex beat `hidden`, so
              on a phone "Sign in" wrapped onto two lines. Phones get the round
              button below, and the hero repeats it (landing.css .hero-in). */}
          <span className="hidden sm:block">
            <CtaLink href="/login" variant="ghost" className="whitespace-nowrap">
              {t("landing.ctaSignIn")}
            </CtaLink>
          </span>
          {/* Phones: Sign in as a round button beside the theme menu. */}
          <Link
            href="/login"
            aria-label={t("landing.ctaSignIn")}
            title={t("landing.ctaSignIn")}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-fg transition-colors hover:bg-surface-hover focus-visible:focus-ring sm:hidden"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 rtl:-scale-x-100" aria-hidden>
              <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" />
            </svg>
          </Link>
          <CtaLink href="/get-started" variant="primary" className="whitespace-nowrap">
            {t("landing.ctaRequestAccess")}
          </CtaLink>
        </div>
      </nav>
    </div>
  );
}
