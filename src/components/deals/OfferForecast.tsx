"use client";

import { useMemo } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { offerForecast, parseTargetCountries, type ForecastKit } from "@/lib/deals/offer-forecast";
import { PLATFORM_LABELS } from "@/lib/media-kit/platforms";
import type { Platform, SponsorshipType } from "@/lib/types/database";

function compact(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

function usd(n: number) {
  return n.toLocaleString("en-US", { maximumFractionDigits: n >= 100 ? 0 : 2 });
}

/** A cost per 1,000 views: cents shown below $100 ($9.68, $25.00), so a range reads evenly. */
function cost(n: number) {
  return n >= 100 ? usd(n) : n.toFixed(2);
}

/**
 * The price-and-views forecast inside "Send an offer" (v0.1.0). Recomputed in
 * the browser as the company changes the deliverable, its amount or its
 * target countries; nothing is sent. Every number comes from
 * lib/deals/offer-forecast.ts, which prices on the same input as the Co-Pilot
 * preview.
 */
export function OfferForecast({
  kit,
  type,
  offered,
  targets,
}: {
  kit: ForecastKit | null;
  type: SponsorshipType;
  /** What the company typed in "Your offer", raw. */
  offered: string;
  /** What it typed in "Target countries", raw. */
  targets: string;
}) {
  const { t, locale } = useTranslation();
  const targetCountries = useMemo(() => parseTargetCountries(targets), [targets]);
  const amount = Number(offered);
  const f = useMemo(
    () =>
      offerForecast({
        kit,
        type,
        targetCountries,
        offeredUsd: Number.isFinite(amount) && amount > 0 ? amount : null,
      }),
    [kit, type, targetCountries, amount],
  );

  const platform = f.platform ? (PLATFORM_LABELS[f.platform as Platform] ?? f.platform) : "";
  const v = f.views;
  const viewsLabel = v.available && v.kind === "shorts" ? t("forecast.shortsLabel") : type === "live_mention" ? t("forecast.liveLabel") : t("forecast.viewsLabel");

  let viewsNote = "";
  if (v.available) {
    if (v.kind === "live_viewers") viewsNote = t("forecast.liveSelf");
    else if (v.source === "self_reported") viewsNote = t("forecast.selfReported", { platform });
    else if (v.low !== null && v.sample) viewsNote = t(v.kind === "shorts" ? "forecast.rangeNoteShorts" : "forecast.rangeNote", { n: v.sample, platform });
    else if (v.rangePending && v.sample) viewsNote = t("forecast.typicalSynced", { n: v.sample, platform });
  }

  const p = f.price;
  const priceNotes: string[] = [];
  if (p) {
    if (p.basis === "creator") priceNotes.push(t("forecast.priceCreator"));
    else if (p.statsBasis === "followers") priceNotes.push(t("forecast.priceFollowers"));
    else if (p.statsBasis === "live") priceNotes.push(t("forecast.priceLive"));
    if (p.shortsFallback && p.basis !== "creator") priceNotes.push(t("forecast.priceShortsFallback"));
    if (targetCountries.length && p.basis !== "creator") priceNotes.push(t("forecast.priceTargets"));
  }

  const offerLine =
    f.offerPosition === "below"
      ? t("forecast.offerBelow", { amount: usd(amount) })
      : f.offerPosition === "within"
        ? t("forecast.offerWithin", { amount: usd(amount) })
        : f.offerPosition === "above"
          ? t("forecast.offerAbove", { amount: usd(amount) })
          : null;
  const offerTone =
    f.offerPosition === "below" ? "text-fg" : f.offerPosition === "within" ? "text-accent" : "text-fg-muted";

  return (
    <section aria-live="polite" className="space-y-3 rounded-control border border-fg/10 bg-surface p-3.5">
      <div>
        <p className="text-sm font-semibold text-fg">{t("forecast.title")}</p>
        <p className="mt-0.5 text-xs text-fg-muted">
          {kit ? t("forecast.lead", { platform }) : t("forecast.leadNoKit")}
        </p>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-fg-muted">{viewsLabel}</dt>
          {v.available ? (
            <dd className="mt-1 space-y-1">
              <p className="text-base font-semibold text-fg tabular-nums">
                {v.low !== null && v.high !== null ? `${compact(v.low, locale)}–${compact(v.high, locale)}` : `~${compact(v.typical, locale)}`}
              </p>
              {v.low !== null ? (
                <p className="text-xs text-fg-muted">{t("forecast.usually", { typical: compact(v.typical, locale) })}</p>
              ) : null}
              {viewsNote ? <p className="text-xs leading-relaxed text-fg-muted">{viewsNote}</p> : null}
            </dd>
          ) : (
            <dd className="mt-1 space-y-1">
              <p className="text-base font-semibold text-fg-muted">{t("forecast.notAvailable")}</p>
              <p className="text-xs leading-relaxed text-fg-muted">{t(`forecast.reasons.${v.reason}`)}</p>
            </dd>
          )}
        </div>

        <div>
          <dt className="text-xs text-fg-muted">{t("forecast.priceLabel")}</dt>
          {p ? (
            <dd className="mt-1 space-y-1">
              <p className="text-base font-semibold text-fg tabular-nums">
                {t("forecast.priceRange", { low: usd(p.lowUsd), high: usd(p.highUsd) })}
              </p>
              <p className="text-xs text-fg-muted">{t("forecast.recommended", { amount: usd(p.recommendedUsd) })}</p>
              {priceNotes.map((line) => (
                <p key={line} className="text-xs leading-relaxed text-fg-muted">{line}</p>
              ))}
            </dd>
          ) : (
            <dd className="mt-1 space-y-1">
              <p className="text-base font-semibold text-fg-muted">{t("forecast.notAvailable")}</p>
              <p className="text-xs leading-relaxed text-fg-muted">{t("forecast.priceNone")}</p>
            </dd>
          )}
        </div>
      </dl>

      {offerLine ? <p className={`text-sm ${offerTone}`}>{offerLine}</p> : null}

      {f.costPer1000 ? (
        <p className="text-xs text-fg-muted">
          {f.costPer1000.fromOffer
            ? t("forecast.costOffer", { amount: usd(f.costPer1000.amountUsd) })
            : t("forecast.costRecommended")}
          {": "}
          <span className="font-semibold text-fg tabular-nums">
            {f.costPer1000.lowUsd === f.costPer1000.highUsd
              ? `$${cost(f.costPer1000.lowUsd)}`
              : `$${cost(f.costPer1000.lowUsd)}–$${cost(f.costPer1000.highUsd)}`}
          </span>
        </p>
      ) : null}

      <p className="text-xs text-fg-subtle">{t("forecast.note")}</p>
    </section>
  );
}
