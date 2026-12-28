/**
 * "Verified by Green Light" (v0.1.1, owner's release plan, 12 January 2027).
 *
 * The badge says two things Green Light can stand behind, and nothing more:
 *
 *   1. A person on the Green Light team reviewed the creator's identity
 *      documents (an approved `creator_kyc` case, §19/§20). This is a manual
 *      document review: no face match or liveness check, so the badge and its
 *      page never say "identity verified".
 *   2. At least one of the creator's platforms is connected through the
 *      platform's own sign-in and its numbers were synced in the last 30 days
 *      (the same freshness rule pricing uses, market-rates.SYNCED_STATS_FRESH_MS).
 *      So the numbers on the media kit come from the platform, not a
 *      screenshot (§1's first promise).
 *
 * Both are needed. The status is worked out every time it is shown, from the
 * rows themselves, so a badge disappears on its own when the account is
 * banned or closed, or when every connection goes stale. Nothing is stored.
 *
 * Pure, so it is unit-tested directly.
 */

export type VerifiedPlatform = "youtube" | "twitch" | "kick" | "instagram" | "tiktok" | "facebook";

/** Synced counts older than this do not count (the same 30 days as pricing). */
export const VERIFIED_SYNC_FRESH_MS = 30 * 86_400_000;

export type VerifiedInput = {
  role: string | null | undefined;
  accountStatus: string | null | undefined;
  bannedAt: string | null | undefined;
  /** reviewed_at of the newest approved creator_kyc case, or null. */
  identityReviewedAt: string | null;
  /** One row per media kit: its platform and the time its numbers were last synced from the platform. */
  kits: { platform: string; syncedAt: string | null }[];
};

export type VerifiedConnection = { platform: VerifiedPlatform; syncedAt: string };

export type VerifiedStatus = {
  verified: boolean;
  /** When the identity documents were reviewed (approved case), or null. */
  identityReviewedAt: string | null;
  /** Platforms whose numbers came from the platform in the last 30 days, newest first. */
  connections: VerifiedConnection[];
  /** What is still needed, in the order the creator would do it. Empty when verified. */
  missing: ("account" | "identity" | "platform")[];
};

const PLATFORMS = new Set<string>(["youtube", "twitch", "kick", "instagram", "tiktok", "facebook"]);

/** The time a kit's numbers were last synced: YouTube keeps its own clock, the rest share stats_synced_at. */
export function kitSyncedAt(kit: {
  platform: string;
  youtube_stats_synced_at?: string | null;
  stats_synced_at?: string | null;
}): string | null {
  return (kit.platform === "youtube" ? kit.youtube_stats_synced_at : kit.stats_synced_at) ?? null;
}

export function verifiedStatus(input: VerifiedInput, now: Date = new Date()): VerifiedStatus {
  const accountOk =
    input.role === "creator" && !input.bannedAt && (input.accountStatus ?? "active") === "active";

  const connections: VerifiedConnection[] = [];
  const seen = new Set<string>();
  for (const kit of input.kits) {
    if (!PLATFORMS.has(kit.platform) || !kit.syncedAt || seen.has(kit.platform)) continue;
    const at = Date.parse(kit.syncedAt);
    if (!Number.isFinite(at) || at > now.getTime() + 60_000) continue;
    if (now.getTime() - at >= VERIFIED_SYNC_FRESH_MS) continue;
    seen.add(kit.platform);
    connections.push({ platform: kit.platform as VerifiedPlatform, syncedAt: new Date(at).toISOString() });
  }
  connections.sort((a, b) => b.syncedAt.localeCompare(a.syncedAt));

  const identityReviewedAt =
    input.identityReviewedAt && Number.isFinite(Date.parse(input.identityReviewedAt)) ? input.identityReviewedAt : null;

  const missing: VerifiedStatus["missing"] = [];
  if (!accountOk) missing.push("account");
  if (!identityReviewedAt) missing.push("identity");
  if (connections.length === 0) missing.push("platform");

  return {
    verified: missing.length === 0,
    identityReviewedAt: accountOk ? identityReviewedAt : null,
    connections: accountOk ? connections : [],
    missing,
  };
}

/** A shareable slug as the media kit makes it: lowercase letters, digits and hyphens. */
export function isSlug(value: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(value);
}
