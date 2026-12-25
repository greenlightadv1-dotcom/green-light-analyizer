"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Alert } from "@/components/ui/Alert";
import { VerifiedTag } from "@/components/deals/VerifiedTag";
import { useTranslation } from "@/components/LocaleProvider";
import {
  disconnectConnectedAccount,
  syncConnectedAccount,
  type ConnectSyncState,
} from "@/lib/connect/actions";
import { PLATFORM_LABELS } from "@/lib/media-kit/platforms";
import type { MediaKit } from "@/lib/media-kit/helpers";
import type { Platform } from "@/lib/types/database";

const pill =
  "inline-flex items-center rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-fg-secondary transition-colors hover:bg-surface-hover hover:text-fg focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50";

function SyncButton() {
  const { pending } = useFormStatus();
  const { t } = useTranslation();
  return (
    <button type="submit" disabled={pending} className={pill}>
      {pending ? t("common.syncing") : t("mediaKit.connect.syncNow")}
    </button>
  );
}

/**
 * Twitch, Kick, TikTok and Facebook account connection (0042). Rendered only when the
 * platform's connection is switched on. "Connected" is read from the kit's
 * stats_synced_at, which only the connection callback and sync ever set and
 * disconnecting clears; the token itself is never visible to the browser.
 */
/**
 * Kick (0051): subscribers and live state from the official API, followers
 * from the public channel page, each labelled with where it came from. The
 * follower count keeps its own read date, since a later read can fail and
 * leave the last good number in place.
 */
function KickStats({ kit }: { kit: MediaKit }) {
  const { t } = useTranslation();
  const followers = kit.public_follower_count ?? null;
  const subscribers = kit.paid_subscriber_count ?? null;
  const gifted = kit.gifted_subscriber_count ?? null;
  return (
    <div className="mt-3 space-y-3">
      <dl className="grid grid-cols-2 gap-3">
        {followers !== null ? (
          <div>
            <dt className="text-xs text-fg-muted">{t("mediaKit.connect.kickFollowers")}</dt>
            <dd className="text-sm font-semibold text-fg tabular-nums">{followers.toLocaleString("en-US")}</dd>
          </div>
        ) : null}
        {subscribers !== null ? (
          <div>
            <dt className="text-xs text-fg-muted">{t("mediaKit.connect.kickSubscribers")}</dt>
            <dd className="text-sm font-semibold text-fg tabular-nums">{subscribers.toLocaleString("en-US")}</dd>
            {gifted ? (
              <dd className="text-xs text-fg-muted">
                {t("mediaKit.connect.kickGifted", { count: gifted.toLocaleString("en-US") })}
              </dd>
            ) : null}
          </div>
        ) : null}
        {kit.live_category ? (
          <div>
            <dt className="text-xs text-fg-muted">{t("mediaKit.connect.kickCategory")}</dt>
            <dd className="text-sm text-fg">{kit.live_category}</dd>
          </div>
        ) : null}
      </dl>
      {kit.live_now === true ? (
        <p className="flex items-center gap-2 text-xs text-fg">
          <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" aria-hidden="true" />
          {t("mediaKit.connect.kickLive", { viewers: (kit.live_viewer_count ?? 0).toLocaleString("en-US") })}
        </p>
      ) : kit.live_now === false ? (
        <p className="text-xs text-fg-muted">{t("mediaKit.connect.kickOffline")}</p>
      ) : null}
      <p className="text-xs leading-relaxed text-fg-muted">{t("mediaKit.connect.kickApiNote")}</p>
      {followers !== null && kit.public_follower_count_at ? (
        <p className="text-xs leading-relaxed text-fg-muted">
          {t("mediaKit.connect.kickFollowersSource", {
            date: new Date(kit.public_follower_count_at).toLocaleDateString(),
          })}
        </p>
      ) : null}
    </div>
  );
}

export function ConnectAccountPanel({
  platform,
  kit,
  demo = false,
}: {
  platform: Platform;
  kit: MediaKit | null;
  /** Preview: the sync and disconnect buttons are drawn but inert. */
  demo?: boolean;
}) {
  const { t } = useTranslation();
  const [state, formAction] = useActionState<ConnectSyncState, FormData>(syncConnectedAccount, {
    error: null,
    synced: false,
  });
  const label = PLATFORM_LABELS[platform];
  const connected = Boolean(kit?.stats_synced_at);

  return (
    <div className="rounded-control border border-line bg-surface-soft p-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-fg-muted">{t("mediaKit.connect.title")}</p>
        {connected ? <VerifiedTag verified /> : null}
      </div>

      {connected && kit ? (
        <>
          <p className="mt-2 text-sm text-fg">
            {t("mediaKit.connect.connectedAs", { handle: kit.platform_handle ?? "—" })}
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            {kit.subscriber_count !== null ? (
              <div>
                <dt className="text-xs text-fg-muted">{t("mediaKit.connect.followers")}</dt>
                <dd className="text-sm text-fg tabular-nums">{kit.subscriber_count.toLocaleString("en-US")}</dd>
              </div>
            ) : null}
            {kit.media_count !== null ? (
              <div>
                <dt className="text-xs text-fg-muted">{t("mediaKit.connect.videos")}</dt>
                <dd className="text-sm text-fg tabular-nums">{kit.media_count.toLocaleString("en-US")}</dd>
              </div>
            ) : null}
            {kit.recent_median_views != null && kit.recent_views_sample ? (
              <div className="col-span-2">
                <dt className="text-xs text-fg-muted">
                  {t("mediaKit.connect.recentMedian", { count: kit.recent_views_sample })}
                </dt>
                <dd className="text-sm text-fg tabular-nums">{kit.recent_median_views.toLocaleString("en-US")}</dd>
              </div>
            ) : null}
          </dl>
          {platform === "kick" ? <KickStats kit={kit} /> : null}
          <p className="mt-2 text-xs text-fg-muted">
            {t("mediaKit.connect.lastSynced", {
              date: new Date(kit.stats_synced_at as string).toLocaleString(),
            })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {demo ? (
              <>
                <button type="button" disabled className={pill}>
                  {t("mediaKit.connect.syncNow")}
                </button>
                <button type="button" disabled className={pill}>
                  {t("mediaKit.connect.disconnect")}
                </button>
              </>
            ) : (
              <>
                <form action={formAction}>
                  <input type="hidden" name="platform" value={platform} />
                  <SyncButton />
                </form>
                <form action={disconnectConnectedAccount}>
                  <input type="hidden" name="platform" value={platform} />
                  <button type="submit" className={pill}>
                    {t("mediaKit.connect.disconnect")}
                  </button>
                </form>
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-xs leading-relaxed text-fg-muted">
            {t("mediaKit.connect.intro", { platform: label })}
          </p>
          {platform === "facebook" ? (
            <p className="mt-2 text-xs leading-relaxed text-fg">{t("mediaKit.connect.metaPagesHint")}</p>
          ) : null}
          <a href={`/api/connect/${platform}/start`} className={`${pill} mt-3`}>
            {t("mediaKit.connect.connectButton", { platform: label })}
          </a>
        </>
      )}

      {state.error ? (
        <div className="mt-2.5">
          <Alert>{t(state.error)}</Alert>
        </div>
      ) : null}
      {state.synced && connected ? <p className="mt-2.5 text-xs text-accent">{t("common.synced")}</p> : null}
    </div>
  );
}
