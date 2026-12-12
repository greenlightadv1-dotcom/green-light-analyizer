"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { LANDING_HTML } from "./markup";
import "./landing.css";

type LandingEngine = { start: (host: HTMLElement, opts: { lang: string }) => () => void };

declare global {
  interface Window {
    GLLanding?: LandingEngine;
  }
}

/**
 * The redesigned public landing (owner-approved, 2026-12-12): G, the guide
 * that follows the visitor; the playground; the one-offer story; and the
 * platform worlds. The markup is static and the behaviour lives in
 * public/landing/engine.js, a plain script that binds to this element and
 * hands back a cleanup function.
 *
 * Keyed on the locale, so a language change remounts it with fresh text.
 * Arabic is written out; the other locales show the English copy, the same
 * arrangement as the other newer pages.
 */
export function LandingRedesign() {
  const { locale } = useTranslation();
  return <LandingBody key={locale} lang={locale} />;
}

function LandingBody({ lang }: { lang: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [engineReady, setEngineReady] = useState(false);

  useEffect(() => {
    const engine = window.GLLanding;
    if (!engineReady || !engine || !host.current) return;
    return engine.start(host.current, { lang });
  }, [engineReady, lang]);

  return (
    <>
      <Script src="/landing/engine.js" strategy="afterInteractive" onReady={() => setEngineReady(true)} />
      <div ref={host} className="lr v-landing" dangerouslySetInnerHTML={{ __html: LANDING_HTML }} />
    </>
  );
}
