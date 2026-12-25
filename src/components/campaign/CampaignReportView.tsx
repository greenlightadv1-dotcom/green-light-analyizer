"use client";

import Link from "next/link";
import { useTranslation } from "@/components/LocaleProvider";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { Metric } from "@/components/ui/Metric";
import { BTN_GHOST, BTN_PRIMARY, Status, TextInput } from "@/components/collab/ui";
import { saveCampaignDestination } from "@/lib/campaign/actions";
import { formatCpv, trackingPath, type CampaignTotals, type CreatorRow, type PostViews } from "@/lib/campaign/report";
import { COMPANY_COMMISSION } from "@/lib/plans";
import { formatCents } from "@/lib/wallet/money";

type Tracking = { available: false } | { available: true; destination: string | null; updatedAt: string | null };

/**
 * A company's campaign report (0059): totals, the tracking-link page, then one
 * card per creator with its views, clicks, cost and cost per view. A number
 * that could not be read shows as "Not available", never as 0. `canEdit` is
 * false for an admin, who sees the same report read-only.
 */
export function CampaignReportView({
  briefId,
  briefTitle,
  rows,
  totals,
  tracking,
  origin,
  generatedAt,
  canEdit,
}: {
  briefId: string;
  briefTitle: string;
  rows: CreatorRow[];
  totals: CampaignTotals;
  tracking: Tracking;
  origin: string;
  generatedAt: string;
  canEdit: boolean;
}) {
  const { t, locale } = useTranslation();
  const n = (v: number | null) => (v === null ? null : new Intl.NumberFormat(locale).format(v));
  const money = (cents: number | null | undefined) => (typeof cents === "number" ? formatCents(cents, locale) : null);
  const when = new Date(generatedAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });

  return (
    <>
      {canEdit ? (
        <Link href={`/briefs/${briefId}`} className="mb-3 inline-block text-xs text-fg-muted hover:text-fg focus-visible:focus-ring">
          ← {t("campaign.back")}
        </Link>
      ) : null}
      <SectionHeader title={t("campaign.title")} description={t("campaign.lead", { title: briefTitle })} />

      <GlassPanel className="mb-4 p-5">
        <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <Metric label={t("campaign.totals.views")} value={n(totals.views)} hint={t("campaign.hints.views")} />
          <Metric
            label={t("campaign.totals.clicks")}
            value={tracking.available ? n(totals.clicks) : null}
            hint={t("campaign.hints.clicks")}
          />
          <Metric label={t("campaign.totals.cost")} value={money(totals.costCents)} hint={t("campaign.hints.cost", { fee: COMPANY_COMMISSION })} />
          <Metric
            label={t("campaign.totals.cpv")}
            value={formatCpv(totals.cpvCents)}
            hint={totals.creatorsWithoutViews > 0 ? t("campaign.hints.cpvSome", { count: totals.creatorsWithoutViews }) : t("campaign.hints.cpv")}
          />
        </dl>
      </GlassPanel>

      <GlassPanel className="mb-4 space-y-3 p-5">
        <h2 className="text-base font-semibold text-fg">{t("campaign.tracking.title")}</h2>
        {!tracking.available ? (
          <p className="text-sm text-fg-muted">{t("campaign.tracking.notSwitchedOn")}</p>
        ) : (
          <>
            <p className="text-sm text-fg-secondary">{t("campaign.tracking.lead")}</p>
            {tracking.destination ? (
              <p className="text-sm text-fg">
                {t("campaign.tracking.current")}{" "}
                <a href={tracking.destination} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className="break-all text-info underline">
                  {tracking.destination}
                </a>
              </p>
            ) : (
              <p className="text-sm text-warning">{t(canEdit ? "campaign.tracking.none" : "campaign.tracking.noneAdmin")}</p>
            )}
            {canEdit ? (
              <ConfirmActionForm
                action={saveCampaignDestination}
                hidden={{ brief_id: briefId }}
                trigger={{ labelKey: "campaign.tracking.save" }}
                triggerClassName={tracking.destination ? BTN_GHOST : BTN_PRIMARY}
                titleKey="campaign.tracking.saveTitle"
                bodyKey="campaign.tracking.saveBody"
                confirmKey="campaign.tracking.saveConfirm"
                successKey="campaign.tracking.saved"
                className="space-y-3"
              >
                <TextInput
                  id="campaign-destination"
                  name="destination"
                  type="url"
                  labelKey="campaign.tracking.destination"
                  hintKey="campaign.tracking.destinationHint"
                  dir="ltr"
                  required
                  maxLength={500}
                  pattern="https://.*"
                  placeholder="https://"
                  defaultValue={tracking.destination ?? ""}
                />
              </ConfirmActionForm>
            ) : null}
          </>
        )}
      </GlassPanel>

      {rows.length === 0 ? (
        <EmptyState title={t("campaign.title")} body={t("campaign.empty")} />
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => (
            <li key={r.collaborationId}>
              <CreatorCard row={r} origin={origin} trackingOn={tracking.available} n={n} money={money} />
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs leading-relaxed text-fg-muted">{t("campaign.note")}</p>
      <p className="mt-1 text-xs text-fg-subtle">{t("campaign.updated", { time: when })}</p>
    </>
  );
}

function CreatorCard({
  row: r,
  origin,
  trackingOn,
  n,
  money,
}: {
  row: CreatorRow;
  origin: string;
  trackingOn: boolean;
  n: (v: number | null) => string | null;
  money: (cents: number | null | undefined) => string | null;
}) {
  const { t } = useTranslation();
  const link = r.trackingCode ? `${origin}${trackingPath(r.trackingCode)}` : null;

  return (
    <GlassPanel className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-fg">{r.creatorName}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Status status={r.status} />
          <Link href={`/collaborations/${r.collaborationId}`} className="text-xs text-fg-muted underline hover:text-fg focus-visible:focus-ring">
            {t("campaign.creator.openCollaboration")}
          </Link>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Metric
          label={t("campaign.totals.views")}
          value={n(r.views)}
          provenance="synced"
          hint={r.linkedPosts > 0 ? t("campaign.creator.counted", { counted: r.countedPosts, total: r.linkedPosts }) : undefined}
        />
        <Metric label={t("campaign.totals.clicks")} value={trackingOn && r.trackingCode ? n(r.clicks) : null} />
        <Metric
          label={t("campaign.totals.cost")}
          value={money(r.cost?.cents)}
          hint={r.cost ? t(`campaign.cost.${r.cost.source}`) : undefined}
        />
        <Metric label={t("campaign.totals.cpv")} value={formatCpv(r.cpvCents)} />
      </dl>

      <div className="space-y-2">
        <h4 className="text-xs font-medium text-fg-secondary">{t("campaign.creator.posts")}</h4>
        {r.posts.length === 0 ? (
          <p className="text-sm text-fg-muted">{t("campaign.creator.noPosts")}</p>
        ) : (
          <ul className="space-y-2">
            {r.posts.map((p) => (
              <PostLine key={p.deliverableId} post={p} n={n} />
            ))}
          </ul>
        )}
      </div>

      {trackingOn ? (
        <div className="space-y-1.5 rounded-control border border-line bg-surface-muted p-3">
          <p className="text-xs font-medium text-fg-secondary">{t("campaign.creator.link")}</p>
          {link ? (
            <div className="flex flex-wrap items-center gap-2">
              <code dir="ltr" className="break-all text-sm text-fg">{link}</code>
              <CopyButton value={link} />
            </div>
          ) : (
            <p className="text-sm text-fg-muted">{t("campaign.creator.noLink")}</p>
          )}
        </div>
      ) : null}
    </GlassPanel>
  );
}

function PostLine({ post: p, n }: { post: PostViews; n: (v: number | null) => string | null }) {
  const { t } = useTranslation();
  const counted = p.status === "ok" && p.views !== null;
  return (
    <li className="rounded-control border border-line p-3 text-sm">
      <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className="block break-all text-info underline">
        {p.url}
      </a>
      <p className={`mt-1 text-xs ${counted ? "font-medium text-fg" : "text-fg-muted"}`}>
        {counted ? t("campaign.viewStatus.ok", { views: n(p.views) ?? "" }) : t(`campaign.viewStatus.${p.status}`)}
      </p>
    </li>
  );
}
