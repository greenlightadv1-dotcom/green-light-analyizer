"use client";

import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { BTN_PRIMARY, BTN_QUIET } from "@/components/wallet/classes";
import { DISCORD_INVITE_URL, WHATSAPP_URL } from "@/lib/constants/contact";
import { CREATOR_PLAN, SUBSCRIPTION_TOOL_KEYS } from "@/lib/plans";
import { FREE_EMAIL_OFFERS_PER_DAY, FREE_MANUAL_ANALYSES_PER_DAY } from "@/lib/billing/free-tier";

const FREE_KEYS = ["freeTier.freeItemAnalyzer", "freeTier.freeItemInbox", "freeTier.freeItemReplies", "freeTier.freeItemMediaKit", "freeTier.freeItemDeals"];

export function SubscriptionView({
  region, priceUsd, suspectedVpn, ipCountry, zoneCountry, activeUntil,
}: {
  region: "mena" | "international";
  priceUsd: number;
  suspectedVpn: boolean;
  ipCountry: string | null;
  zoneCountry: string | null;
  activeUntil: string | null;
}) {
  const { t, locale } = useTranslation();
  const price = `$${priceUsd}`;
  const until = activeUntil
    ? new Date(activeUntil).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <>
      <SectionHeader title={t("subscription.title")} description={t("subscription.description")} />

      {suspectedVpn ? (
        <GlassPanel className="mb-4 border-warning/40 p-5" role="alert">
          <h2 className="text-base font-semibold text-fg">{t("subscription.checkTitle")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-fg-muted">
            {t("subscription.checkBody", {
              ip: ipCountry ?? t("subscription.checkUnknown"),
              tz: zoneCountry ?? t("subscription.checkUnknown"),
            })}
          </p>
        </GlassPanel>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <GlassPanel className="p-6 lg:col-span-2">
          <p className="text-sm text-fg-muted">{t(CREATOR_PLAN.nameKey)}</p>
          <p className="mt-2 text-sm font-medium text-accent">{t("subscription.firstMonthFree")}</p>
          <p className="mt-1 text-4xl font-semibold text-fg" dir="ltr">{price}<span className="text-base font-normal text-fg-muted"> / {locale === "ar" ? "شهر" : "mo"}</span></p>
          <p className="mt-2 text-sm text-fg-muted">
            {t("subscription.afterFree", { price })}
          </p>
          <p className="mt-3 text-xs text-fg-muted">
            {t("subscription.pricingFor", { region: t(region === "mena" ? "subscription.regionMena" : "subscription.regionIntl") })}
            {" · "}
            {t("subscription.detectedFromConnection")}
          </p>

          <h2 className="mt-6 text-base font-semibold text-fg">{t("subscription.includesTitle")}</h2>
          <ul className="mt-3 grid gap-2 text-sm leading-relaxed text-fg-muted sm:grid-cols-2">
            {SUBSCRIPTION_TOOL_KEYS.map((key) => (
              <li key={key} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-green" aria-hidden />
                <span>{t(key)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-fg-muted">{t("freeTier.subscribedNote")}</p>
          {/* 2027-01-02: the deal tools stay free without the subscription. */}
          <h2 className="mt-6 text-base font-semibold text-fg">{t("freeTier.freeTitle")}</h2>
          <ul className="mt-3 grid gap-2 text-sm leading-relaxed text-fg-muted sm:grid-cols-2">
            {FREE_KEYS.map((key) => (
              <li key={key} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-fg/30" aria-hidden />
                <span>{t(key, { manual: FREE_MANUAL_ANALYSES_PER_DAY, email: FREE_EMAIL_OFFERS_PER_DAY })}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-fg-muted">{t("subscription.commissionNote")}</p>
        </GlassPanel>

        <div className="space-y-4">
          <GlassPanel className="p-5">
            <h2 className="text-base font-semibold text-fg">{t("subscription.statusTitle")}</h2>
            <p className="mt-2 text-sm text-fg-muted">
              {until ? t("subscription.statusActive", { date: until }) : t("subscription.statusInactive")}
            </p>
          </GlassPanel>
          <GlassPanel className="p-5">
            <h2 className="text-base font-semibold text-fg">{t("subscription.paymentTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t("subscription.paymentSoon")}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" disabled className={BTN_PRIMARY}>{t("subscription.payButton")}</button>
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={BTN_QUIET}>{t("subscription.activate")}</a>
              <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={BTN_QUIET}>Discord</a>
            </div>
          </GlassPanel>
        </div>
      </div>
    </>
  );
}
