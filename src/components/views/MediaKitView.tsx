"use client";

import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { CountryShareList } from "@/components/media-kit/CountryShareList";
import { CreatorProfileCard } from "@/components/media-kit/CreatorProfileCard";
import { ClassificationForm } from "@/components/onboarding/ClassificationForm";
import { DocumentsUpload } from "@/components/uploads/DocumentsUpload";
import { PlatformCard } from "@/components/media-kit/PlatformCard";
import { PublicSectionsCard } from "@/components/public-kit/PublicSectionsCard";
import type { VisibilityField } from "@/lib/portfolio/rules";
import { ShareableLinkCard } from "@/components/media-kit/ShareableLinkCard";
import { VerificationPanel } from "@/components/media-kit/VerificationPanel";
import { YoutubeSyncPanel } from "@/components/media-kit/YoutubeSyncPanel";
import { ContentPerformancePanel } from "@/components/media-kit/ContentPerformancePanel";
import type { KitVideo } from "@/lib/media-kit/queries";
import type { MediaKitSnapshot } from "@/lib/types/database";
import { InstagramSyncPanel } from "@/components/media-kit/InstagramSyncPanel";
import { ConnectAccountPanel } from "@/components/media-kit/ConnectAccountPanel";
import { Alert } from "@/components/ui/Alert";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { isRealOAuthPlatform } from "@/lib/oauth/platforms";
import { kitByPlatform, type MediaKit } from "@/lib/media-kit/helpers";
import {
  MAX_CONNECTIONS,
  PLATFORMS,
  PLATFORM_LABELS,
  accountConnectAvailable,
  canAddConnection,
  verificationAvailability,
} from "@/lib/media-kit/platforms";
import type { Profile } from "@/lib/auth";
import type { CountryShare, OAuthPlatform, Platform } from "@/lib/types/database";
import { isVerifiedGeoFresh } from "@/lib/oauth/youtube-freshness";
import { VerifiedCard } from "@/components/verified/VerifiedCard";
import type { VerifiedStatus } from "@/lib/verified/rules";

/** Media kit (§7), presentation only. Shared with /preview. */
export function MediaKitView({
  profile,
  kits,
  snapshots = [],
  videos = [],
  oauthConnected = null,
  oauthError = null,
  accountConnected = null,
  connectError = null,
  oauthConfigured,
  accountConnectConfigured = {},
  demo = false,
  verified = null,
  visibility = null,
}: {
  /** The public media kit's section switches (§55); null hides the card (preview). */
  visibility?: Record<VisibilityField, boolean> | null;
  /** "Verified by Green Light" status, worked out on the server (v0.1.1). Null: the card is not shown (preview). */
  verified?: VerifiedStatus | null;
  profile: Profile;
  kits: MediaKit[];
  /** The creator's own growth snapshots (0025); empty means no growth to show. */
  snapshots?: MediaKitSnapshot[];
  /** Recent YouTube uploads from the last sync (0035). */
  videos?: KitVideo[];
  /** Preview: the classification form and document upload are inert. */
  demo?: boolean;
  /** Set right after a successful /api/oauth/[platform]/callback redirect. */
  oauthConnected?: string | null;
  oauthError?: string | null;
  /** Set after /api/connect/[platform]/callback (0042): a platform, or "platform:reason". */
  accountConnected?: string | null;
  connectError?: string | null;
  /** Whether each OAuth platform's app is registered on this environment. */
  oauthConfigured?: Partial<Record<OAuthPlatform, boolean>>;
  /** Twitch, Kick and TikTok: this environment holds the platform's app keys. */
  accountConnectConfigured?: Partial<Record<"twitch" | "kick" | "tiktok" | "facebook", boolean>>;
}) {
  const { t } = useTranslation();
  const byPlatform = kitByPlatform(kits);
  const limit = MAX_CONNECTIONS;
  /**
   * A platform whose connection works here gets Connect instead of Add: the
   * callback creates the card and fills it from the platform's own API, so
   * typing it in by hand first is never needed. YouTube and Instagram use
   * /api/oauth, Twitch, Kick and TikTok /api/connect (0042). The preview
   * shows the button for every platform with connection code, inert.
   */
  const connectFor = (platform: Platform): { href: string | null } | null => {
    if (isRealOAuthPlatform(platform)) {
      if (verificationAvailability(platform) !== "available") return null;
      if (demo) return { href: null };
      return oauthConfigured?.[platform as OAuthPlatform] === true
        ? { href: `/api/oauth/${platform}/start` }
        : null;
    }
    if (platform === "twitch" || platform === "kick" || platform === "tiktok" || platform === "facebook") {
      if (demo) return { href: null };
      return accountConnectAvailable(platform) && accountConnectConfigured[platform] === true
        ? { href: `/api/connect/${platform}/start` }
        : null;
    }
    return null;
  };

  const verifiedCount = kits.filter((k) => isVerifiedGeoFresh(k)).length;

  return (
    <>
      <SectionHeader
        title={t("mediaKit.title")}
        description={t("mediaKit.description")}
      />

      {oauthConnected ? (
        <div className="mb-4">
          <Alert tone="info">
            {t("mediaKit.connectedNote", {
              platform: PLATFORM_LABELS[oauthConnected as Platform] ?? oauthConnected,
            })}
          </Alert>
        </div>
      ) : null}
      {oauthError ? (
        <div className="mb-4">
          <Alert>
            {t("mediaKit.connectFailedNote", {
              platform: PLATFORM_LABELS[oauthError as Platform] ?? oauthError,
            })}
          </Alert>
        </div>
      ) : null}

      {accountConnected && PLATFORMS.includes(accountConnected as Platform) ? (
        <div className="mb-4">
          <Alert tone="info">
            {t("mediaKit.connect.connectedBanner", { platform: PLATFORM_LABELS[accountConnected as Platform] })}
          </Alert>
        </div>
      ) : null}
      {connectError ? <ConnectErrorBanner value={connectError} /> : null}

      {/* The link card is empty until the profile is saved, so it only takes
          space once there is a link to share. */}
      {profile.shareable_slug ? (
        <div className="mb-4 grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <CreatorProfileCard profile={profile} />
          </div>
          <div className="space-y-4">
            <ShareableLinkCard slug={profile.shareable_slug} />
            {visibility ? <PublicSectionsCard visibility={visibility} publicPath={`/p/${profile.shareable_slug}`} demo={demo} /> : null}
          </div>
        </div>
      ) : (
        <div className="mb-4">
          <CreatorProfileCard profile={profile} />
        </div>
      )}

      {verified ? <VerifiedCard status={verified} slug={profile.shareable_slug ?? null} /> : null}

      {/* Feature 3: the controlled classification Discovery and G filter on. */}
      {/* Collapsed: set once in Get set up, edited here only when needed. */}
      <GlassPanel as="details" className="group mb-4 p-5 sm:p-6">
        <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-base font-semibold text-fg">{t("onboarding.step.classification.title")}</span>
            <span className="mt-1 block text-sm text-fg/60">{t("onboarding.step.classification.body")}</span>
          </span>
          <span aria-hidden className="mt-0.5 text-lg leading-none text-fg-muted transition-transform group-open:rotate-90 rtl:-scale-x-100">›</span>
        </summary>
        <div className="mt-4" />
        <ClassificationForm
          demo={demo}
          initial={{
            categories: profile.creator_categories ?? [],
            games: profile.creator_games ?? [],
            tags: profile.creator_tags ?? [],
            formats: profile.content_formats ?? [],
          }}
        />
        <details className="mt-6 border-t border-fg/10 pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-fg">{t("onboarding.documentsTitle")}</summary>
          <p className="mt-1 mb-4 text-sm text-fg/60">{t("onboarding.documentsBody")}</p>
          <DocumentsUpload demo={demo} />
        </details>
      </GlassPanel>

      <div id="connections" className="mb-4 grid scroll-mt-24 gap-4 sm:grid-cols-3">
        <GlassPanel className="p-5">
          <p className="text-sm font-medium text-fg-muted">
            {t("mediaKit.platforms")}
          </p>
          <p className="mt-1.5 text-lg font-semibold text-fg tabular-nums">
            {kits.length} <span className="text-sm text-fg-muted">/ {limit}</span>
          </p>
          <p className="mt-2 text-xs text-fg-muted">
            {t("mediaKit.planLabel")}{" "}
            {canAddConnection(kits.length)
              ? t("mediaKit.canConnectMore")
              : t("mediaKit.allConnectionsUsed")}
          </p>
        </GlassPanel>

        <GlassPanel className="p-5">
          <p className="text-sm font-medium text-fg-muted">
            {t("mediaKit.verifiedAudiences")}
          </p>
          <p className="mt-1.5 text-lg font-semibold text-fg tabular-nums">
            {verifiedCount}
          </p>
          <p className="mt-2 text-xs text-fg-muted">
            {t("mediaKit.verifiedIncluded")}
          </p>
        </GlassPanel>

        <GlassPanel className="p-5">
          <p className="text-sm font-medium text-fg-muted">
            {t("mediaKit.pricingImpact")}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-fg/60">
            {verifiedCount > 0
              ? t("mediaKit.pricingImpactVerified")
              : t("mediaKit.pricingImpactUnverified")}
          </p>
        </GlassPanel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2" data-g-say="appShell.say.platforms">
        {PLATFORMS.map((platform) => {
          const kit = byPlatform.get(platform) ?? null;
          const isNew = !kit;
          const blocked = isNew && !canAddConnection(kits.length);
          const connect = isNew && !blocked ? connectFor(platform) : null;

          return (
            <div key={platform} className="space-y-3">
              <PlatformCard
                platform={platform}
                kit={kit}
                locked={blocked}
                lockReason={t("mediaKit.lockReason", {
                  limit,
                  platform: PLATFORM_LABELS[platform],
                })}
                verifiedGeoConnected={
                  isRealOAuthPlatform(platform) && isVerifiedGeoFresh(kit)
                }
                connect={connect}
              />

              {kit && (accountConnectAvailable(platform) || (demo && kit.stats_synced_at)) ? (
                <ConnectAccountPanel platform={platform} kit={kit} demo={demo} />
              ) : null}

              {kit ? (
                <GlassPanel className="space-y-4 p-5">
                  {/*
                    §7.2: the verified column is shown when it exists, the
                    declared one otherwise, and each is labelled. Falling back
                    silently would present self-reported data in the position a
                    sponsor reads as verified.
                  */}
                  <CountryShareList
                    shares={
                      (isVerifiedGeoFresh(kit)
                        ? (kit.verified_top_countries as CountryShare[] | null)
                        : (kit.declared_top_countries as CountryShare[] | null)) ??
                      null
                    }
                    // Older than 30 days is not shown as verified (G1).
                    verified={isVerifiedGeoFresh(kit)}
                    emptyHint={t("mediaKit.noAudienceGeoYet")}
                  />

                  <VerificationPanel
                    platform={platform}
                    connected={kit.analytics_oauth_connected === true}
                    configured={oauthConfigured?.[platform as OAuthPlatform] === true}
                    demo={demo}
                  />

                  {platform === "youtube" ? (
                    <>
                      <YoutubeSyncPanel kit={kit} snapshots={snapshots.filter((s) => s.media_kit_id === kit.id)} />
                      <ContentPerformancePanel videos={videos.filter((v) => v.media_kit_id === kit.id)} complete={kit.recent_videos_complete === true} />
                    </>
                  ) : null}

                  {platform === "instagram" &&
                  kit.analytics_oauth_connected === true ? (
                    <InstagramSyncPanel kit={kit} />
                  ) : null}
                </GlassPanel>
              ) : null}
            </div>
          );
        })}
      </div>

    </>
  );
}

const CONNECT_ERRORS = ["unavailable", "denied", "state", "token", "account", "taken", "save", "reconnect"] as const;

/** `connect_error=<platform>:<reason>` from the connect callback; unknown values show nothing. */
function ConnectErrorBanner({ value }: { value: string }) {
  const { t } = useTranslation();
  const [platform, reason] = value.split(":");
  if (!PLATFORMS.includes(platform as Platform)) return null;
  if (!(CONNECT_ERRORS as readonly string[]).includes(reason)) return null;
  return (
    <div className="mb-4">
      <Alert>{t(`mediaKit.connect.errors.${reason}`, { platform: PLATFORM_LABELS[platform as Platform] })}</Alert>
    </div>
  );
}
