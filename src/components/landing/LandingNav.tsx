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
          <span className="whitespace-nowrap text-base font-semibold tracking-tight text-fg" dir="ltr">Green Light</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageMenu />
          <ThemeMenu />
          {/* On a phone the words "Sign in" wrapped onto two lines, so there it
              is a round icon button with the same label for screen readers;
              from sm up the worded button returns. A wrapper hides each: the
              button's own inline-flex beat `hidden`. */}
          <Link
            href="/login"
            aria-label={t("landing.ctaSignIn")}
            title={t("landing.ctaSignIn")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg transition-colors hover:bg-surface-hover focus-visible:focus-ring sm:hidden"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
          </Link>
          <span className="hidden sm:block">
            <CtaLink href="/login" variant="ghost" className="whitespace-nowrap">
              {t("landing.ctaSignIn")}
            </CtaLink>
          </span>
          <CtaLink href="/get-started" variant="primary" className="whitespace-nowrap">
            {t("landing.ctaRequestAccess")}
          </CtaLink>
        </div>
      </nav>
    </div>
  );
}
