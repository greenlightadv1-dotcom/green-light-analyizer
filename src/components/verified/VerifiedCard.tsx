"use client";

import Link from "next/link";
import { CopyButton } from "@/components/ui/CopyButton";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { siteUrl } from "@/lib/constants/site";
import { PLATFORM_LABELS } from "@/lib/media-kit/platforms";
import type { VerifiedStatus } from "@/lib/verified/rules";
import { VerifiedBadge } from "./VerifiedBadge";

/**
 * The creator's own "Verified by Green Light" card on the media kit (v0.1.1):
 * whether they have the badge, what is left if not, and the link and image to
 * put in their bio and media kit. The status comes from the server
 * (lib/verified/server.ts); this card only shows it.
 */
export function VerifiedCard({ status, slug }: { status: VerifiedStatus; slug: string | null }) {
  const { t, locale } = useTranslation();
  const tag = locale === "ar" ? "ar-EG" : "en-GB";
  const date = (iso: string) => new Date(iso).toLocaleDateString(tag, { day: "numeric", month: "long", year: "numeric" });
  const k = "verified.card.";
  const pageUrl = slug ? `${siteUrl()}/p/${slug}/verified` : null;
  const imageUrl = slug ? `${siteUrl()}/p/${slug}/verified/badge` : null;
  const platforms = status.connections.map((c) => PLATFORM_LABELS[c.platform]).join(locale === "ar" ? " و" : ", ");

  return (
    <GlassPanel className="mb-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-fg">{t(`${k}title`)}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-fg-muted">{t(`${k}lead`)}</p>
        </div>
        {status.verified ? <VerifiedBadge href={slug ? `/p/${slug}/verified` : undefined} /> : null}
      </div>

      {status.verified ? (
        <div className="mt-4 space-y-1.5 text-sm text-fg-secondary">
          <p className="font-medium text-fg">{t(`${k}have`)}</p>
          {status.identityReviewedAt ? <p>✓ {t(`${k}reviewedOn`, { date: date(status.identityReviewedAt) })}</p> : null}
          {platforms ? <p>✓ {t(`${k}connectedList`, { platforms })}</p> : null}
        </div>
      ) : (
        <div className="mt-4 space-y-2 text-sm">
          <p className="font-medium text-fg">{t(`${k}notYet`)}</p>
          <ul className="space-y-2">
            {status.missing.map((m) => (
              <li key={m} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-fg-secondary">
                <span>○ {t(`${k}missing.${m}`)}</span>
                {m === "identity" ? (
                  <Link href="/verification" className="text-accent underline underline-offset-4">{t(`${k}identityAction`)}</Link>
                ) : m === "platform" ? (
                  <a href="#connections" className="text-accent underline underline-offset-4">{t(`${k}platformAction`)}</a>
                ) : null}
              </li>
            ))}
            {status.identityReviewedAt ? <li className="text-success">✓ {t(`${k}reviewedOn`, { date: date(status.identityReviewedAt) })}</li> : null}
            {platforms ? <li className="text-success">✓ {t(`${k}connectedList`, { platforms })}</li> : null}
          </ul>
        </div>
      )}

      {status.verified ? (
        pageUrl && imageUrl ? (
          <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-fg-muted">{t(`${k}linkLabel`)}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 rounded-control border border-line bg-surface-muted px-3 py-2 font-mono text-xs break-all text-fg" dir="ltr">
                  {pageUrl.replace(/^https?:\/\//, "")}
                </code>
                <CopyButton value={pageUrl} />
              </div>
              <p className="mt-1.5 text-xs text-fg-muted">{t(`${k}linkNote`)}</p>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-fg-muted">{t(`${k}imageLabel`)}</p>
              <a href={imageUrl} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element -- generated per request; hides itself once the badge lapses. */}
                <img src={imageUrl} alt={t("verified.badge")} width={240} height={72} className="h-auto w-60" />
              </a>
              <p className="mt-1.5 text-xs">
                <a href={imageUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">{t(`${k}download`)}</a>
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-xs text-fg-muted">{t(`${k}noSlug`)}</p>
        )
      ) : null}

      <p className="mt-4 text-xs leading-relaxed text-fg-muted">{t(`${k}lapseNote`)}</p>
    </GlassPanel>
  );
}
