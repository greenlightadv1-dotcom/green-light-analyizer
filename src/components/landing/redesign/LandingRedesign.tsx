"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { LANDING_HTML } from "./markup";
import { INTEGRATION_STATUS } from "@/lib/media-kit/platforms";
import "./landing.css";

type LandingEngine = { start: (host: HTMLElement, opts: { lang: string; live: string[] }) => () => void };

/** Account connections the operator has switched on, the same list the Pricing page reads. */
const LIVE_CONNECTIONS = (["twitch", "kick", "tiktok"] as const).filter((p) => INTEGRATION_STATUS[p] === "available");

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

  // Start the engine once its script has run. The body remounts when the
  // saved locale is read on first load, often while the script is still
  // downloading, and next/script's onReady does not fire for that second
  // mount, so wait for window.GLLanding directly instead.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let tries = 0;
    let timer: number | undefined;
    const tryStart = () => {
      const engine = window.GLLanding;
      if (engine && host.current) {
        stop = engine.start(host.current, { lang, live: [...LIVE_CONNECTIONS] });
        return;
      }
      if (++tries < 200) timer = window.setTimeout(tryStart, 50);
    };
    tryStart();
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      stop?.();
    };
  }, [lang]);

  return (
    <>
      <Script src="/landing/engine.js" strategy="afterInteractive" />
      <div ref={host} className="lr v-landing" dangerouslySetInnerHTML={{ __html: LANDING_HTML }} />
    </>
  );
}
