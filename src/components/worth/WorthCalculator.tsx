"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { useTranslation } from "@/components/LocaleProvider";
import { GLamp } from "@/components/g/GLamp";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import {
  WORTH_AUDIENCES,
  WORTH_NICHES,
  WORTH_PLATFORMS,
  isLivePlatform,
  worthPrices,
  type WorthAudience,
  type WorthPlatform,
} from "@/lib/worth/calculator";

const INPUT =
  "h-11 w-full rounded-control border border-line-strong bg-surface px-3.5 text-sm text-fg placeholder:text-fg-subtle transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 focus:outline-none dark:focus:border-brand-green";
const LABEL = "block text-sm font-medium text-fg-secondary";

function usd(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

/**
 * "Know your worth": the creator types their numbers, prices appear as they
 * type. All the arithmetic is lib/worth/calculator.ts (the analyzer's own
 * fixedPrice), run here in the browser; nothing is sent or stored.
 */
export function WorthCalculator() {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const [platform, setPlatform] = useState<WorthPlatform>("youtube");
  const [followers, setFollowers] = useState("");
  const [views, setViews] = useState("");
  const [shorts, setShorts] = useState("");
  const [niche, setNiche] = useState("gaming");
  const [audience, setAudience] = useState<WorthAudience>("egypt");

  const live = isLivePlatform(platform);
  const prices = useMemo(
    () =>
      worthPrices({
        platform,
        followers: followers,
        avgViews: views,
        shortsViews: shorts,
        niche,
        audience,
      }),
    [platform, followers, views, shorts, niche, audience],
  );

  const deliverableLabel = (type: string) =>
    t(platform === "youtube" && type === "post" ? "worth.deliverables.post_youtube" : `worth.deliverables.${type}`);

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:py-12">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" aria-label={t("worth.back")} className="inline-block rounded-full focus-visible:focus-ring">
          <ThemedLogo size={36} />
        </Link>
        <div className="flex items-center gap-1">
          <LanguageMenu />
          <ThemeMenu />
        </div>
      </header>

      <div className="mt-8 flex items-start gap-4">
        <GLamp size={44} state={prices.length ? "happy" : "idle"} className="mt-1 shrink-0" />
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">{t("worth.eyebrow")}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-fg sm:text-4xl">{t("worth.title")}</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-fg-muted">{t("worth.lead")}</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <section className="rounded-card border border-line bg-surface p-6" aria-label={t("worth.title")}>
          <fieldset>
            <legend className={LABEL}>{t("worth.platform")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {WORTH_PLATFORMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={platform === p}
                  onClick={() => setPlatform(p)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition focus-visible:focus-ring ${
                    platform === p
                      ? "border-forest bg-forest text-white dark:border-brand-green dark:bg-brand-green dark:text-ink"
                      : "border-line-strong text-fg-secondary hover:border-forest dark:hover:border-brand-green"
                  }`}
                >
                  {t(`worth.platforms.${p}`)}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="w-views" className={LABEL}>{t(live ? "worth.avgLive" : "worth.avgViews")}</label>
              <input id="w-views" inputMode="numeric" dir="ltr" className={INPUT} value={views} onChange={(e) => setViews(e.target.value)} placeholder={live ? "300" : "25,000"} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="w-followers" className={LABEL}>{t("worth.followers")}</label>
              <input id="w-followers" inputMode="numeric" dir="ltr" className={INPUT} value={followers} onChange={(e) => setFollowers(e.target.value)} placeholder="150,000" />
            </div>
            {platform === "youtube" ? (
              <div className="space-y-1.5">
                <label htmlFor="w-shorts" className={LABEL}>{t("worth.shortsViews")}</label>
                <input id="w-shorts" inputMode="numeric" dir="ltr" aria-describedby="w-shorts-hint" className={INPUT} value={shorts} onChange={(e) => setShorts(e.target.value)} placeholder="40,000" />
                <p id="w-shorts-hint" className="text-xs text-fg-muted">{t("worth.shortsHint")}</p>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <label htmlFor="w-niche" className={LABEL}>{t("worth.niche")}</label>
              <select id="w-niche" className={INPUT} value={niche} onChange={(e) => setNiche(e.target.value)}>
                {WORTH_NICHES.map((n) => (
                  <option key={n} value={n}>{t(`worth.niches.${n}`)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="w-audience" className={LABEL}>{t("worth.audience")}</label>
              <select id="w-audience" className={INPUT} value={audience} onChange={(e) => setAudience(e.target.value as WorthAudience)}>
                {WORTH_AUDIENCES.map((a) => (
                  <option key={a} value={a}>{t(`worth.audiences.${a}`)}</option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-5 text-xs text-fg-muted">{t("worth.private")}</p>
        </section>

        <section aria-live="polite" aria-labelledby="w-results">
          <h2 id="w-results" className="text-lg font-semibold text-fg">{t("worth.resultsTitle")}</h2>
          {prices.length === 0 ? (
            <p className="mt-3 rounded-card border border-dashed border-line-strong p-6 text-sm text-fg-muted">{t("worth.empty")}</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-fg-muted">{t("worth.resultsLead")}</p>
              <ul className="mt-4 space-y-3">
                {prices.map((p, i) => (
                  <motion.li
                    key={`${platform}-${p.type}`}
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: reduce ? 0 : i * 0.05 }}
                    className="rounded-card border border-line bg-surface p-5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-semibold text-fg">{deliverableLabel(p.type)}</h3>
                      <p className="text-sm text-fg-muted">
                        {t("worth.recommended")}{" "}
                        <span className="text-2xl font-semibold tabular-nums text-fg" dir="ltr">{usd(p.recommendedUsd)}</span>
                      </p>
                    </div>
                    <p className="mt-1 text-sm tabular-nums text-fg-secondary" dir="auto">
                      {t("worth.range", { low: p.lowUsd.toLocaleString("en-US"), high: p.highUsd.toLocaleString("en-US") })}
                    </p>
                    {p.basis === "followers" ? <p className="mt-2 text-xs text-fg-muted">{t("worth.basisFollowers")}</p> : null}
                    {p.shortsFallback ? <p className="mt-2 text-xs text-fg-muted">{t("worth.shortsFallback")}</p> : null}
                  </motion.li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-4 text-xs leading-relaxed text-fg-muted">{t("worth.note")}</p>

          <div className="mt-6 rounded-card bg-forest p-6 text-white">
            <h2 className="text-lg font-semibold">{t("worth.ctaTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/80">{t("worth.ctaBody")}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link
                href="/get-started/creator"
                className="inline-flex h-11 items-center rounded-full bg-brand-green px-5 text-sm font-semibold text-ink transition hover:bg-[#57d61d] focus-visible:focus-ring"
              >
                {t("worth.ctaApply")}
              </Link>
              <Link href="/analyzer" className="text-sm font-semibold text-white underline-offset-4 hover:underline">
                {t("worth.ctaSignedIn")}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
