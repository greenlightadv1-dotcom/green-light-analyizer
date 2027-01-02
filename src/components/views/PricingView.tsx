"use client";

import Link from "next/link";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { IntegrationStatusBadge } from "@/components/media-kit/IntegrationStatusBadge";
import { useTranslation } from "@/components/LocaleProvider";
import { DISCORD_INVITE_URL, WHATSAPP_URL } from "@/lib/constants/contact";
import { SUPPORT_EMAIL } from "@/lib/constants/legal";
import {
  INTEGRATION_LABELS,
  INTEGRATION_PLATFORMS,
  INTEGRATION_STATUS,
  type IntegrationStatus,
} from "@/lib/media-kit/platforms";
import { COMPANY_COMMISSION, CREATOR_COMMISSION, CREATOR_PLAN, SUBSCRIPTION_TOOL_KEYS } from "@/lib/plans";
import { useSupportOpenNow } from "@/components/support/useSupportOpenNow";
import type { Profile } from "@/lib/auth";

const STATUS_NOTE_KEY: Record<IntegrationStatus, string> = {
  available: "integrations.availableNote",
  in_development: "integrations.inDevelopmentNote",
  manual: "integrations.manualNote",
  planned: "integrations.plannedNote",
};

const LINK_CLASS =
  "inline-flex items-center text-sm text-accent underline underline-offset-4 transition hover:brightness-110";

/**
 * Pricing — the unified Creator Plan and free Company Access (lib/plans.ts),
 * the platform integrations exactly as they stand today
 * (media-kit/platforms.ts INTEGRATION_STATUS), and the support channels with
 * their published hours (lib/support.ts). No in-app billing (§4).
 */
export function PricingView({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const openNow = useSupportOpenNow();
  const isCreatorSide = profile.role !== "company";

  return (
    <>
      <SectionHeader title={t("pricing.title")} description={t("pricing.description")} />

      <div className="grid gap-4 lg:grid-cols-3">
        <GlassPanel
          className={`flex flex-col p-6 lg:col-span-2 ${isCreatorSide ? "border-brand-green/40 ring-1 ring-brand-green/20" : ""}`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-fg">{t(CREATOR_PLAN.nameKey)}</h2>
            {profile.role === "creator" ? (
              <span className="rounded-full border border-brand-green/30 bg-brand-green/10 px-2.5 py-1 text-xs font-medium text-accent">
                {t("pricing.yourPlan")}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-sm text-fg-muted">{t("pricing.creatorSummary")}</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-control bg-brand-green/10 p-4">
              <p className="text-3xl font-semibold text-fg">{CREATOR_COMMISSION}</p>
              <p className="mt-1 text-sm text-fg-muted">{t("fees.creatorLabel")}</p>
            </div>
            <div className="rounded-control bg-fg/5 p-4">
              <p className="text-3xl font-semibold text-fg">{COMPANY_COMMISSION}</p>
              <p className="mt-1 text-sm text-fg-muted">{t("fees.companyLabel")}</p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-fg-muted">{t("fees.summary")}</p>
          <p className="mt-1 text-sm font-medium text-fg">{t("fees.example")}</p>
          <p className="mt-2 text-xs leading-relaxed text-fg-muted">{t("fees.settlement")}</p>

          {/* Owner decision 2027-01-02 (lib/billing/free-tier.ts): the deal tools are free, the daily content tools are the subscription. */}
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-fg">{t("freeTier.freeTitle")}</h3>
              <ul className="mt-2 grid gap-2 text-sm leading-relaxed text-fg/65">
                {CREATOR_PLAN.featureKeys.map((key) => (
                  <li key={key} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-fg/30" aria-hidden />
                    <span>{t(key)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-fg">{t("freeTier.toolsTitle")}</h3>
              <ul className="mt-2 grid gap-2 text-sm leading-relaxed text-fg/65">
                {SUBSCRIPTION_TOOL_KEYS.map((key) => (
                  <li key={key} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-green" aria-hidden />
                    <span>{t(key)}</span>
                  </li>
                ))}
              </ul>
              {profile.role === "creator" ? (
                <Link href="/subscription" className={`${LINK_CLASS} mt-3`}>{t("freeTier.seePlan")}</Link>
              ) : null}
            </div>
          </div>

          <p className="mt-5 text-xs leading-relaxed text-fg-muted">{t("pricing.fairUseNote")}</p>
        </GlassPanel>

        <GlassPanel
          className={`flex flex-col p-6 ${!isCreatorSide ? "border-brand-green/40 ring-1 ring-brand-green/20" : ""}`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-fg">{t("pricing.companyName")}</h2>
            {profile.role === "company" ? (
              <span className="rounded-full border border-brand-green/30 bg-brand-green/10 px-2.5 py-1 text-xs font-medium text-accent">
                {t("pricing.yourPlan")}
              </span>
            ) : null}
          </div>
          <p className="mt-4 text-2xl font-semibold text-fg">{t("pricing.companyFree")}</p>
          <p className="mt-3 flex-1 text-sm leading-relaxed text-fg/60">{t("pricing.companiesNote")}</p>
        </GlassPanel>
      </div>

      <GlassPanel as="section" className="mt-4 p-6">
        <h2 className="text-base font-semibold text-fg">{t("integrations.title")}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">{t("integrations.description")}</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {INTEGRATION_PLATFORMS.map((platform) => {
            const status = INTEGRATION_STATUS[platform];
            return (
              <li key={platform} className="rounded-control border border-line bg-surface-soft p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-fg">{INTEGRATION_LABELS[platform]}</span>
                  <IntegrationStatusBadge status={status} />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-fg-muted">{t(STATUS_NOTE_KEY[status])}</p>
              </li>
            );
          })}
        </ul>
      </GlassPanel>

      <GlassPanel as="section" className="mt-4 p-6">
        <h2 className="text-base font-semibold text-fg">{t("support.title")}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-fg/60">{t("support.hours")}</p>
        <p className="mt-1 text-xs leading-relaxed text-fg-muted">{t("support.hoursNote")}</p>
        {openNow === null ? null : (
          <p className={`mt-2 text-xs font-medium ${openNow ? "text-accent" : "text-fg-muted"}`}>
            {openNow ? t("support.openNow") : t("support.closedNow")}
          </p>
        )}

        <ul className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-6">
          <li>
            <a href={`mailto:${SUPPORT_EMAIL}`} className={LINK_CLASS}>
              {t("support.email")}: {SUPPORT_EMAIL}
            </a>
          </li>
          <li>
            <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
              {t("support.discord")}
            </a>
          </li>
          <li>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
              {t("support.whatsapp")}
            </a>
          </li>
        </ul>
      </GlassPanel>
    </>
  );
}
