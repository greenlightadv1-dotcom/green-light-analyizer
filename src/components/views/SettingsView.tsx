"use client";

import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { AccountCard } from "@/components/settings/AccountCard";
import { DeleteAccountCard } from "@/components/settings/DeleteAccountCard";
import { InboundAliasCard } from "@/components/settings/InboundAliasCard";
import { WhatsAppSettingsCard } from "@/components/settings/WhatsAppSettingsCard";
import { TwoFactorCard } from "@/components/settings/TwoFactorCard";
import { PasskeysCard } from "@/components/settings/PasskeysCard";
import { ClaudeConnectionsCard } from "@/components/settings/ClaudeConnectionsCard";
import type { ConnectionItem } from "@/lib/mcp/oauth-server";
import { StyleProfileCard } from "@/components/settings/StyleProfileCard";
import type { SavedStyle } from "@/lib/style/server";
import { VoiceCard } from "@/components/settings/VoiceCard";
import type { SavedVoice, VoiceSampleRow } from "@/lib/style/voice-server";
import { NewsInterestsCard } from "@/components/settings/NewsInterestsCard";
import type { Interests } from "@/lib/news/interests";
import { Alert } from "@/components/ui/Alert";
import { passkeysEnabled } from "@/lib/auth/passkeys";
import { useTranslation } from "@/components/LocaleProvider";
import type { Profile } from "@/lib/auth";

/**
 * Settings, presentation only. Shared with /preview.
 *
 * No plan/billing or promo-code UI here anymore — that moved to the new
 * /pricing page (§4.3: billing is Discord-only, and the plan cards now live
 * where a creator would actually go looking for them, not tucked into
 * Settings). This page is Account + the email intake pipeline + WhatsApp.
 * Everything about a platform — connect, sync, disconnect, reach, category,
 * self-reported geography (§7.1/§7.3) — lives on the Media Kit (§25), so no
 * platform is managed in two places.
 */
export function SettingsView({
  profile,
  twoFactor = false,
  recoveryLeft = null,
  recovered = false,
  claudeConnections,
  style,
  voice,
  newsInterests,
  demo = false,
}: {
  profile: Profile;
  /** Whether the account has a verified authenticator factor (settings page reads it). */
  twoFactor?: boolean;
  /** Unused two-factor recovery codes, or null when unknown (table 0054 absent). */
  recoveryLeft?: number | null;
  /** Arrived here after a recovery code turned two-factor off. */
  recovered?: boolean;
  /** Claude connector connections (§46); null when 0063 is not applied, undefined on /preview. */
  claudeConnections?: ConnectionItem[] | null;
  /** The creator's content style (§47): undefined when 0064 is absent or not a creator, null when none saved. */
  style?: SavedStyle | null;
  /** The creator's voice from their videos (§52): undefined when 0066 is absent, on /preview, or not a creator. */
  voice?: { voice: SavedVoice | null; samples: VoiceSampleRow[] };
  /** The creator's news niches (§51): undefined when 0065 is absent, on /preview, or not a creator. */
  newsInterests?: Interests;
  demo?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <>
      <SectionHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <AccountCard profile={profile} demo={demo} />

        {/*
          Platform connections moved to the Media Kit (§25, 2026-12-01): a
          creator now connects, syncs and disconnects a platform beside its
          data, so nothing about a platform lives in two places.
        */}
        <WhatsAppSettingsCard profile={profile} demo={demo} />

        {recovered ? (
          <div className="lg:col-span-2">
            <Alert tone="info">{t("authFlow.mfa.recovery.recovered")}</Alert>
          </div>
        ) : null}

        <div className="lg:col-span-2">
          <TwoFactorCard enabled={twoFactor} recoveryLeft={recoveryLeft} demo={demo} />
        </div>

        {demo || passkeysEnabled() ? (
          <div className="lg:col-span-2">
            <PasskeysCard demo={demo} />
          </div>
        ) : null}

        {profile.role === "creator" ? (
          <div className="lg:col-span-2">
            <StyleProfileCard saved={demo ? null : style} demo={demo} />
          </div>
        ) : null}

        {profile.role === "creator" && !demo ? (
          <div className="lg:col-span-2">
            <VoiceCard initial={voice} />
            <NewsInterestsCard initial={newsInterests} />
          </div>
        ) : null}

        <div className="lg:col-span-2">
          <ClaudeConnectionsCard items={demo ? [] : (claudeConnections ?? null)} demo={demo} />
        </div>

        <div className="lg:col-span-2">
          <InboundAliasCard alias={profile.inbound_alias} />
        </div>

        {profile.role !== "admin" ? (
          <div className="lg:col-span-2">
            <DeleteAccountCard demo={demo} />
          </div>
        ) : null}
      </div>
    </>
  );
}
