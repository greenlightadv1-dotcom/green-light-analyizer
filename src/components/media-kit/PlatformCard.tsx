"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { saveMediaKit, type MediaKitState } from "@/lib/media-kit/actions";
import { formatCountryShares } from "@/lib/media-kit/countries";
import { PLATFORM_LABELS } from "@/lib/media-kit/platforms";
import { isRealOAuthPlatform } from "@/lib/oauth/platforms";
import { isFresh, youtubeStatsSynced } from "@/lib/g/provenance";
import { PLATFORM_TILE } from "@/lib/ui/logo-tile";
import { RATE_CARD_TYPES, parseRateCard, rateFieldName, statsPriceUsd } from "@/lib/deals/rate-card";
import type { MediaKit } from "@/lib/media-kit/queries";
import type { CountryShare, Platform } from "@/lib/types/database";

/** The platform's own colour as a tile, matching the deal rows' company tiles. */
function PlatformTile({ platform }: { platform: Platform }) {
  const tile = PLATFORM_TILE[platform];
  return (
    <span className="app-logo-tile" style={{ background: tile.bg, color: tile.fg }} aria-hidden="true">
      {tile.letter}
    </span>
  );
}

const CONNECT_BUTTON =
  "inline-flex h-10 items-center justify-center rounded-full bg-forest px-5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:focus-ring dark:bg-brand-green dark:text-ink";

function SaveButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  const { t } = useTranslation();
  return (
    <Button type="submit" disabled={pending} className="w-auto px-5">
      {pending ? t("common.saving") : label}
    </Button>
  );
}

/**
 * The creator's own price per deliverable on this platform (0052). Beside each
 * field, the price the saved stats give, so the creator sees both numbers the
 * company will see. Blank means no price for that one.
 */
function RateCardFields({ platform, kit }: { platform: Platform; kit: MediaKit | null }) {
  const { t } = useTranslation();
  const card = parseRateCard(kit?.rate_card ?? null);
  return (
    <fieldset className="space-y-3 rounded-xl border border-line p-4">
      <legend className="px-1 text-sm font-semibold text-fg">{t("rateCard.title")}</legend>
      <p className="text-xs leading-relaxed text-fg-muted">{t("rateCard.intro")}</p>
      {/* Lets the save tell "cleared every price" from "never set one", so an
          all-blank form writes nothing (and works before 0052 is applied). */}
      <input type="hidden" name="rate_card_had" value={Object.keys(card).length ? "1" : ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        {RATE_CARD_TYPES.map((type) => {
          const stats = kit ? statsPriceUsd(kit, type) : null;
          return (
            <Field
              key={type}
              id={`${platform}-${rateFieldName(type)}`}
              name={rateFieldName(type)}
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              dir="ltr"
              label={`${t(`authPages.offer.types.${type}`)} (USD)`}
              placeholder={t("rateCard.placeholder")}
              hint={
                stats !== null
                  ? t("rateCard.statsHint", { price: `$${stats.toLocaleString("en-US")}` })
                  : t("rateCard.noStats")
              }
              defaultValue={card[type] ?? ""}
            />
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * The editable half of a platform card: everything §7.1 asks a creator to
 * supply. Verified fields are not here and cannot be — the RLS column grants
 * withhold them from the browser's identity entirely (§7.2).
 */
export function PlatformCard({
  platform,
  kit,
  locked,
  lockReason,
  verifiedGeoConnected = false,
  connect = null,
}: {
  platform: Platform;
  kit: MediaKit | null;
  /** True when the §8 connection limit blocks adding this new platform. */
  locked: boolean;
  lockReason?: string;
  /**
   * True once a real OAuth connection (youtube/instagram) supplies
   * verified_top_countries for this kit. Replaces the manual "Where your
   * audience is" field with a note pointing at the verified data shown
   * below — everything else here (reach, category, language) stays
   * editable, since no OAuth connection provides any of that.
   */
  verifiedGeoConnected?: boolean;
  /**
   * A platform with a working connection and no card yet is connected, not
   * typed in: the card shows its Connect button in place of Add, and no
   * manual form. `href` null draws the button inert (preview).
   */
  connect?: { href: string | null } | null;
}) {
  const { t } = useTranslation();
  const [state, formAction] = useActionState<MediaKitState, FormData>(
    saveMediaKit,
    { error: null, savedPlatform: null },
  );
  // Closed by default: an empty form for every platform not yet added made the
  // page a wall of inputs. The creator opens one by choosing to add it.
  const [open, setOpen] = useState(false);

  const saved = state.savedPlatform === platform && !state.error;
  // A connected YouTube/Instagram account is identified by its OAuth
  // connection, so the manual handle field is redundant — hide it and point
  // to the one place the connection is managed (§7.3, Settings).
  const oauthManaged = isRealOAuthPlatform(platform) && kit?.analytics_oauth_connected === true;
  // A connected YouTube channel's average views is the synced median of its
  // recent uploads, never typed. Without a connection the field stays manual.
  const now = new Date();
  const youtubeSynced = youtubeStatsSynced(platform, kit?.youtube_stats_synced_at, now);
  const viewsAuto =
    platform === "youtube"
      ? oauthManaged || youtubeSynced
      : isFresh(kit?.stats_synced_at, now) && kit?.recent_median_views != null;
  // The sync writes engagement too, so once it has, the field is not typed.
  const engagementAuto = youtubeSynced && kit?.engagement_rate != null;
  // Header label: verified over an analytics connection; synced when the
  // platform's own counts are fresh (YouTube public stats, or a connected
  // Twitch/Kick/TikTok account); otherwise typed by the creator.
  const kitSource: "verified" | "synced" | "self_reported" = kit?.analytics_oauth_connected
    ? "verified"
    : youtubeSynced || isFresh(kit?.stats_synced_at, now)
      ? "synced"
      : "self_reported";
  const syncedFollowers =
    kit?.subscriber_count != null && kit.subscriber_count > 0
      ? kit.subscriber_count
      : kit?.public_follower_count != null && kit.public_follower_count > 0
        ? kit.public_follower_count
        : null;
  // No card yet and a working connection: Connect is the only way in.
  const connectOnly = !kit && connect !== null;

  if (locked) {
    return (
      <GlassPanel className="p-5 opacity-60">
        <div className="flex items-center gap-3">
          <PlatformTile platform={platform} />
          <h2 className="text-lg font-semibold text-fg">{PLATFORM_LABELS[platform]}</h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-fg-muted">
          {lockReason}
        </p>
      </GlassPanel>
    );
  }

  return (
    <GlassPanel className="p-5 sm:p-[22px]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PlatformTile platform={platform} />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-fg">{PLATFORM_LABELS[platform]}</h2>
            {kit ? (
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-fg-muted">
                {kit.platform_handle ? <span className="truncate" dir="ltr">{kit.platform_handle}</span> : null}
                <span className={`app-sig !h-6 !text-xs ${kitSource === "self_reported" ? "y" : "g"}`}>
                  <span className="dot" aria-hidden="true" />
                  {t(kitSource === "verified" ? "badges.verified" : kitSource === "synced" ? "badges.synced" : "badges.selfReported")}
                </span>
              </p>
            ) : null}
          </div>
        </div>
        {connectOnly ? null : (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className={
            kit || open
              ? "text-xs text-fg-muted transition hover:text-fg/80"
              : "inline-flex items-center rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-fg-secondary transition-colors hover:bg-surface-hover hover:text-fg focus-visible:focus-ring"
          }
        >
          {open ? t("common.close") : kit ? t("common.edit") : t("common.add")}
        </button>
        )}
      </div>

      {connectOnly ? (
        <div className="mt-4 space-y-3">
          {/* Kick's API has no follower count, so its line says what connecting does prove. */}
          <p className="text-[13px] leading-relaxed text-fg-muted">
            {platform === "kick"
              ? t("mediaKit.connect.kickNote")
              : t("mediaKit.connect.intro", { platform: PLATFORM_LABELS[platform] })}
          </p>
          {connect?.href ? (
            <a href={connect.href} className={CONNECT_BUTTON}>
              {t("mediaKit.connect.connectButton", { platform: PLATFORM_LABELS[platform] })}
            </a>
          ) : (
            <span className={`${CONNECT_BUTTON} cursor-not-allowed opacity-60`} aria-disabled="true">
              {t("mediaKit.connect.connectButton", { platform: PLATFORM_LABELS[platform] })}
            </span>
          )}
        </div>
      ) : null}

      {!open || connectOnly ? null : (
        <form action={formAction} className="mt-4 space-y-4">
          <input type="hidden" name="platform" value={platform} />

          {oauthManaged ? (
            <p className="rounded-control border border-line bg-surface-soft px-3.5 py-2.5 text-xs leading-relaxed text-fg-muted">
              {t("mediaKit.handleManagedByConnection")}
            </p>
          ) : (
            <Field
              id={`${platform}-handle`}
              name="platform_handle"
              label={t("mediaKit.handleOrLink")}
              hint={t("mediaKit.handleOrLinkHint")}
              defaultValue={kit?.platform_handle ?? ""}
              placeholder="@yourchannel · youtube.com/@yourchannel"
              dir="ltr"
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {viewsAuto && platform === "youtube" ? (
              <>
                {/* Long videos and Shorts each on their own reach (2026-12-28). */}
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-fg-muted">{t("mediaKit.avgViewsLong")}</p>
                  <p className="rounded-control border border-line bg-surface-soft px-3.5 py-2.5 text-sm text-fg tabular-nums">
                    {kit?.recent_median_views != null
                      ? kit.recent_median_views.toLocaleString("en-US")
                      : kit?.youtube_stats_synced_at
                        ? t("mediaKit.noLongVideos")
                        : t("mediaKit.avgViewsAwaiting")}
                  </p>
                  <p className="text-xs text-fg-muted">{t("mediaKit.avgViewsLongAuto")}</p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-fg-muted">{t("mediaKit.avgViewsShorts")}</p>
                  <p className="rounded-control border border-line bg-surface-soft px-3.5 py-2.5 text-sm text-fg tabular-nums">
                    {kit?.shorts_median_views != null
                      ? kit.shorts_median_views.toLocaleString("en-US")
                      : kit?.youtube_stats_synced_at
                        ? t("mediaKit.shortsNotEnough")
                        : t("mediaKit.avgViewsAwaiting")}
                  </p>
                  <p className="text-xs text-fg-muted">{t("mediaKit.avgViewsShortsAuto")}</p>
                </div>
              </>
            ) : viewsAuto ? (
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-fg-muted">{t("mediaKit.avgViews")}</p>
                <p className="rounded-control border border-line bg-surface-soft px-3.5 py-2.5 text-sm text-fg tabular-nums">
                  {kit?.recent_median_views != null
                    ? kit.recent_median_views.toLocaleString("en-US")
                    : t("mediaKit.avgViewsAwaiting")}
                </p>
                <p className="text-xs text-fg-muted">{t("mediaKit.avgViewsAuto")}</p>
              </div>
            ) : (
              <Field
                id={`${platform}-views`}
                name="avg_views"
                type="number"
                min={0}
                label={t("mediaKit.avgViews")}
                defaultValue={kit?.avg_views ?? ""}
              />
            )}
            <Field
              id={`${platform}-ccv`}
              name="avg_ccv"
              type="number"
              min={0}
              label={t("mediaKit.avgCcv")}
              hint={t("mediaKit.avgCcvHint")}
              defaultValue={kit?.avg_ccv ?? ""}
            />
          </div>

          {/* Followers: the connected account's count when there is one;
              otherwise the creator types it (0053) and it feeds the price. */}
          {syncedFollowers !== null ? (
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-fg-muted">{t("rateCard.followersLabel")}</p>
              <p className="rounded-xl border border-line bg-surface-soft px-3.5 py-2.5 text-sm text-fg tabular-nums">
                {syncedFollowers.toLocaleString("en-US")}
              </p>
              <p className="text-xs text-fg-muted">{t("rateCard.followersSynced")}</p>
            </div>
          ) : (
            <>
            <input type="hidden" name="followers_had" value={kit?.declared_follower_count ? "1" : ""} />
            <Field
              id={`${platform}-followers`}
              name="declared_follower_count"
              type="number"
              min={0}
              label={t("rateCard.followersLabel")}
              hint={t("rateCard.followersHint")}
              defaultValue={kit?.declared_follower_count ?? ""}
            />
            </>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {engagementAuto ? (
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-fg-muted">{t("mediaKit.engagementPct")}</p>
                <p className="rounded-xl border border-line bg-surface-soft px-3.5 py-2.5 text-sm text-fg tabular-nums">
                  {`${Number(kit?.engagement_rate)}%`}
                </p>
                <p className="text-xs text-fg-muted">{t("mediaKit.engagementAuto")}</p>
              </div>
            ) : (
              <Field
                id={`${platform}-engagement`}
                name="engagement_rate"
                type="number"
                step="0.01"
                min={0}
                max={100}
                label={t("mediaKit.engagementPct")}
                hint={t("mediaKit.engagementHint")}
                defaultValue={kit?.engagement_rate ?? ""}
              />
            )}
            <Field
              id={`${platform}-category`}
              name="content_category"
              label={t("mediaKit.category")}
              placeholder="gaming, tech, beauty…"
              defaultValue={kit?.content_category ?? ""}
            />
          </div>

          <Field
            id={`${platform}-language`}
            name="content_language"
            label={t("mediaKit.language")}
            placeholder="Arabic, English…"
            defaultValue={kit?.content_language ?? ""}
          />

          {verifiedGeoConnected ? (
            <div className="rounded-control border border-brand-green/20 bg-brand-green/5 p-3">
              <p className="text-xs leading-relaxed text-accent">
                {t("mediaKit.audienceGeoVerifiedNote")}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label
                htmlFor={`${platform}-countries`}
                className="block text-sm font-medium text-fg-muted"
              >
                {t("mediaKit.whereAudienceIs")}
              </label>
              <textarea
                id={`${platform}-countries`}
                name="declared_top_countries"
                rows={4}
                defaultValue={formatCountryShares(
                  kit?.declared_top_countries as CountryShare[] | null,
                )}
                placeholder={"EG 40\nSA 25\nAE 15"}
                className="w-full resize-y rounded-control border border-line-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-fg placeholder:text-fg-subtle transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 dark:focus:border-brand-green focus:outline-none"
              />
              <p className="text-xs text-fg-muted">
                {t("mediaKit.countriesHint")}
              </p>
            </div>
          )}

          <RateCardFields platform={platform} kit={kit} />

          {state.error ? <Alert>{t(state.error)}</Alert> : null}
          {saved ? <Alert tone="info">{t("common.saved")}</Alert> : null}

          <SaveButton label={kit ? t("mediaKit.saveChanges") : t("mediaKit.addPlatform")} />
        </form>
      )}
    </GlassPanel>
  );
}
