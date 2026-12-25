"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useTranslation } from "@/components/LocaleProvider";
import { IntegrationStatusBadge } from "@/components/media-kit/IntegrationStatusBadge";
import {
  disconnectAnalytics,
  syncVerifiedGeo,
  type SyncVerifiedGeoState,
} from "@/lib/media-kit/actions";
import {
  VERIFICATION_SUPPORT,
  verificationAvailability,
} from "@/lib/media-kit/platforms";
import { isRealOAuthPlatform } from "@/lib/oauth/platforms";
import type { Platform } from "@/lib/types/database";

/**
 * The §7.3 connection lifecycle — connect, sync verified geography, disconnect
 * — for one platform, living inside that platform's Media Kit card. The Media
 * Kit is the single home for everything about a platform (owner request,
 * 2026-12-01): the connection used to live in Settings and this panel only
 * linked there, which read as "managed in two places".
 *
 * Four honest states (media-kit/platforms.ts):
 *   connected      — verified geo is live; offer Sync now + Disconnect
 *   available      — operational (YouTube); offer Connect, unless the app is
 *                    not registered on this env (configured=false)
 *   in-development — could support it but not operational yet (Instagram)
 *   unsupported    — no API, so stats stay self-reported
 */
const CONNECT_CLASSNAME =
  "inline-flex items-center justify-center rounded-lg border border-brand-green/30 bg-brand-green/10 px-3.5 py-2 text-xs font-medium text-accent transition hover:bg-brand-green/20";

function SyncButton({ demo }: { demo: boolean }) {
  const { pending } = useFormStatus();
  const { t } = useTranslation();
  return (
    <button
      type={demo ? "button" : "submit"}
      disabled={pending}
      className="text-xs text-accent underline underline-offset-4 transition hover:text-fg disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? t("common.syncing") : t("mediaKit.syncNow")}
    </button>
  );
}

export function VerificationPanel({
  platform,
  connected,
  configured = false,
  demo = false,
}: {
  platform: Platform;
  connected: boolean;
  /** Whether this platform's OAuth app is registered on this environment. */
  configured?: boolean;
  demo?: boolean;
}) {
  const { t } = useTranslation();
  const support = VERIFICATION_SUPPORT[platform];
  const availability = verificationAvailability(platform);
  const [syncState, syncAction] = useActionState<SyncVerifiedGeoState, FormData>(
    syncVerifiedGeo,
    { error: null, synced: false },
  );

  if (connected) {
    return (
      <div className="rounded-control border border-brand-green/20 bg-brand-green/5 p-3.5">
        <p className="text-xs leading-relaxed text-fg/60">
          {t("mediaKit.syncingFromSource", { source: support.source })}
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-4">
          <form action={demo ? undefined : syncAction}>
            <input type="hidden" name="platform" value={platform} />
            <SyncButton demo={demo} />
          </form>
          <form action={demo ? undefined : disconnectAnalytics}>
            <input type="hidden" name="platform" value={platform} />
            <button
              type={demo ? "button" : "submit"}
              className="text-xs text-fg-muted underline underline-offset-4 transition hover:text-fg/80"
            >
              {t("common.disconnect")}
            </button>
          </form>
        </div>
        {syncState.error ? <p className="mt-2 text-xs text-danger">{t(syncState.error)}</p> : null}
        {syncState.synced ? <p className="mt-2 text-xs text-accent">{t("common.synced")}</p> : null}
        <p className="mt-2 text-xs leading-relaxed text-fg-muted">{t("mediaKit.disconnectClearsNote")}</p>
      </div>
    );
  }

  if (availability === "unsupported") {
    return (
      <div className="rounded-control border border-line bg-surface-soft p-3.5">
        <p className="text-xs leading-relaxed text-fg-muted">{t(`authPages.platformNote.${platform}`)}</p>
      </div>
    );
  }

  if (availability === "in-development") {
    return (
      <div className="rounded-control border border-line bg-surface-soft p-3.5">
        <IntegrationStatusBadge status="in_development" />
        <p className="mt-2 text-xs leading-relaxed text-fg-muted">
          {t("mediaKit.inDevelopmentNote", { source: support.source })}
        </p>
      </div>
    );
  }

  // available + not connected
  return (
    <div className="rounded-control border border-line bg-surface-soft p-3.5">
      <p className="text-xs leading-relaxed text-fg-muted">{t(`authPages.platformNote.${platform}`)}</p>
      {platform === "instagram" ? (
        <p className="mt-2 text-xs leading-relaxed text-fg">{t("mediaKit.connect.metaPagesHint")}</p>
      ) : null}
      {isRealOAuthPlatform(platform) && configured ? (
        demo ? (
          <span aria-disabled="true" className={`${CONNECT_CLASSNAME} mt-2.5 opacity-50`}>
            {t("common.connect")}
          </span>
        ) : (
          <a href={`/api/oauth/${platform}/start`} className={`${CONNECT_CLASSNAME} mt-2.5`}>
            {t("common.connect")}
          </a>
        )
      ) : isRealOAuthPlatform(platform) ? (
        <p className="mt-2.5 text-xs leading-relaxed text-warning/60">{t("mediaKit.pendingReview")}</p>
      ) : null}
    </div>
  );
}
