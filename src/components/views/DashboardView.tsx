"use client";

import { GLamp } from "@/components/g/GLamp";
import { CountUp } from "@/components/ui/CountUp";
import Link from "next/link";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { EnableNotifications } from "@/components/push/EnableNotifications";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { DealList } from "@/components/dashboard/DealList";
import { WeekPlan, type WeekPlanItem } from "@/components/dashboard/WeekPlan";
import { CopyButton } from "@/components/ui/CopyButton";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { NEXT_STEP_HREF, nextStep } from "@/lib/dashboard/next-step";
import { isProfileIncomplete } from "@/lib/media-kit/profile-completeness";
import type { DealChatListItem } from "@/lib/deals/queries";
import type { MediaKit } from "@/lib/media-kit/queries";
import type { Profile } from "@/lib/auth";
import { isVerifiedGeoFresh } from "@/lib/oauth/youtube-freshness";
import { dealKpis } from "@/lib/ui/logo-tile";
import { RemindersPanel } from "@/components/reminders/RemindersPanel";
import type { Reminder } from "@/lib/reminders/rules";

/**
 * Creator dashboard, presentation only, laid out as in the approved demo:
 * four figure cards, recent deals on the left, and the alias, G's note and
 * audience verification on the right. Every figure comes from the creator's
 * own deals and media kit; with no data a card says so rather than show 0%.
 *
 * Split from the page so the same markup renders both from live data and from
 * the mock dataset at /preview. A preview that reimplemented the UI would drift
 * from it within a week and stop being worth looking at.
 */
export function DashboardView({
  profile,
  chats,
  kits,
  week = null,
  basePath = "",
  reminders = [],
}: {
  /** "Waiting for you" (v0.1.2), worked out on the server. */
  reminders?: Reminder[];
  profile: Profile;
  chats: DealChatListItem[];
  kits: MediaKit[];
  /** This week's Content Plan items and today's date (YYYY-MM-DD), read on the server. */
  week?: { today: string; items: WeekPlanItem[] } | null;
  /** Link prefix; the UI preview passes "/preview" to stay inside itself. */
  basePath?: string;
}) {
  const { t } = useTranslation();
  const recent = chats.slice(0, 5);
  const kpi = dealKpis(chats);
  const verifiedKits = kits.filter((k) => isVerifiedGeoFresh(k)).length;
  const verifiedPct = kits.length ? Math.round((verifiedKits / kits.length) * 100) : null;
  const incompleteProfile = isProfileIncomplete(profile, kits);
  const step = nextStep({
    profileIncomplete: incompleteProfile,
    channelConnected: kits.some((k) => k.analytics_oauth_connected),
    dealCount: chats.length,
    newDealCount: kpi.waiting,
  });
  const typeLabel = (c: DealChatListItem) =>
    c.sponsorship_type ? t(`authPages.offer.types.${c.sponsorship_type}`) : t("inbox.unspecifiedDeliverable");

  return (
    <>
      <SectionHeader
        title={t("dashboard.welcomeBack", { name: profile.full_name.split(" ")[0] })}
        description={t("dashboard.subtitle")}
        action={
          <Link
            href={`${basePath}/analyzer`}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-forest px-5 text-[15px] font-semibold text-white transition hover:brightness-110 focus-visible:focus-ring dark:bg-brand-green dark:text-ink"
          >
            <span aria-hidden="true">+</span>
            {t("appShell.analyze")}
          </Link>
        }
      />

      {basePath === "" ? <div className="mb-4"><EnableNotifications /></div> : null}

      <RemindersPanel reminders={reminders} />

      <section className="app-kpis" aria-label={t("appShell.kpi.open")}>
        <div className="glass-panel app-kpi is-lime">
          <small>{t("appShell.kpi.open")}</small>
          <b><CountUp value={kpi.open} /></b>
          <span className="delta">{t("appShell.kpi.openDelta", { count: kpi.waiting })}</span>
        </div>
        <div className="glass-panel app-kpi">
          <small>{t("appShell.kpi.value")}</small>
          <b className="text-fg" dir="ltr">
            {kpi.value === null ? "—" : <>$<CountUp value={kpi.value} grouped /></>}
          </b>
          <span className="delta">{kpi.value === null ? t("appShell.kpi.none") : t("appShell.kpi.valueDelta")}</span>
        </div>
        <div className="glass-panel app-kpi">
          <small>{t("appShell.kpi.room")}</small>
          <b className="text-fg" dir="ltr">
            {kpi.roomPct === null ? "—" : <>{kpi.roomPct > 0 ? "+" : ""}<CountUp value={kpi.roomPct} />%</>}
          </b>
          <span className="delta">{kpi.roomPct === null ? t("appShell.kpi.none") : t("appShell.kpi.roomDelta")}</span>
        </div>
        <div className="glass-panel app-kpi">
          <small>{t("appShell.kpi.verified")}</small>
          <b className="text-fg" dir="ltr">
            {verifiedPct === null ? "—" : <><CountUp value={verifiedPct} />%</>}
          </b>
          <span className="delta">
            {verifiedPct === null ? t("appShell.kpi.none") : t("appShell.kpi.verifiedDelta", { count: verifiedKits, total: kits.length })}
          </span>
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0">
          {recent.length === 0 ? (
            <EmptyState title={t("dashboard.noDealsYetTitle")} body={t("dashboard.noDealsYetBody")} />
          ) : (
            <DealList
              chats={recent}
              total={chats.length}
              title={(c) => ({ text: c.sender_email, ltr: true, sub: typeLabel(c) })}
              basePath={basePath}
            />
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <GlassPanel className="p-[22px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-fg">{t("dashboard.inboundAlias")}</h2>
              {profile.inbound_alias ? <CopyButton value={profile.inbound_alias} /> : null}
            </div>
            <p className="mt-3 rounded-control bg-forest-strong px-4 py-3 font-mono text-sm break-all text-brand-green" dir="ltr">
              {profile.inbound_alias ?? t("dashboard.notIssuedYet")}
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-fg-muted">{t("dashboard.forwardEmailNote")}</p>
          </GlassPanel>

          {/* G's note: the next step the creator's own data points to. */}
          <Link
            href={`${basePath}${NEXT_STEP_HREF[step.kind]}`}
            className="glass-panel group flex items-start gap-3.5 p-[22px] transition hover:-translate-y-0.5"
          >
            <GLamp size={44} state="happy" />
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-accent">{t("appShell.gNoticed")}</span>
              <span className="mt-1 block text-base font-semibold text-fg">
                {t(`ux.next.${step.kind}Title`, { count: step.kind === "inbox" ? step.count : 0 })}
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-fg-muted">{t(`ux.next.${step.kind}Body`)}</span>
              <span className="mt-2 inline-block text-sm font-semibold text-accent group-hover:underline">{t(`ux.next.${step.kind}Cta`)}</span>
            </span>
          </Link>

          {week ? <WeekPlan today={week.today} items={week.items} basePath={basePath} /> : null}

          {/*
            §7.2/§7.4 made concrete: the reason to connect analytics is that
            unverified geography caps a high-value deal at yellow. Saying that
            beats a generic "connect your accounts" prompt.
          */}
          <GlassPanel className="p-[22px]">
            <h2 className="text-lg font-bold text-fg">{t("dashboard.audienceVerification")}</h2>
            {verifiedKits > 0 ? (
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">
                {t("dashboard.audienceVerifiedNote", {
                  count: verifiedKits,
                  total: kits.length,
                  platformWord: t(kits.length === 1 ? "dashboard.platformSingular" : "dashboard.platformPlural"),
                })}
              </p>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">
                {t("dashboard.audienceUnverifiedNote")} {t("dashboard.audienceUnverifiedCanUpgrade")}
              </p>
            )}
            <Link href={`${basePath}/media-kit`} className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">
              {t("dashboard.openMediaKit")}
            </Link>
          </GlassPanel>
        </div>
      </div>
    </>
  );
}
