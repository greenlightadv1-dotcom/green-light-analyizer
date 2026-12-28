import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { isSlug, kitSyncedAt, verifiedStatus, type VerifiedStatus } from "./rules.ts";

/**
 * Reads behind "Verified by Green Light" (rules.ts).
 *
 * Service role, because a visitor of the public badge page has no session and
 * a company's session cannot read another account's verification case or
 * media kits. The access boundary is therefore here: every read is scoped to
 * one profile id (or slug), and only the fixed fields below leave this file.
 * No document, case detail, reviewer, note or stat value is returned: only
 * the review date, platform names and sync dates.
 *
 * Fails closed: any read error means "not verified", never a badge.
 */

type ProfileRow = {
  id: string;
  role: string | null;
  account_status?: string | null;
  banned_at: string | null;
  full_name: string;
  avatar_url: string | null;
  shareable_slug: string | null;
};

async function statusFor(admin: ReturnType<typeof createAdminClient>, profile: ProfileRow): Promise<VerifiedStatus> {
  const [cases, kits] = await Promise.all([
    admin
      .from("verification_cases")
      .select("reviewed_at")
      .eq("profile_id", profile.id)
      .eq("kind", "creator_kyc")
      .eq("status", "approved")
      .not("reviewed_at", "is", null)
      .order("reviewed_at", { ascending: false })
      .limit(1),
    admin.from("media_kits").select("platform, youtube_stats_synced_at, stats_synced_at").eq("creator_id", profile.id),
  ]);
  if (cases.error || kits.error) {
    log.error("verified.read_failed", { error: cases.error ?? kits.error });
    return verifiedStatus({ role: null, accountStatus: null, bannedAt: null, identityReviewedAt: null, kits: [] });
  }
  return verifiedStatus({
    role: profile.role,
    accountStatus: profile.account_status ?? "active",
    bannedAt: profile.banned_at,
    identityReviewedAt: (cases.data?.[0]?.reviewed_at as string | null | undefined) ?? null,
    kits: ((kits.data ?? []) as { platform: string; youtube_stats_synced_at: string | null; stats_synced_at: string | null }[]).map(
      (k) => ({ platform: k.platform, syncedAt: kitSyncedAt(k) }),
    ),
  });
}

/** The caller's own status (the media kit card). */
export async function loadVerifiedStatus(profileId: string): Promise<VerifiedStatus | null> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .select("id, role, account_status, banned_at, full_name, avatar_url, shareable_slug")
      .eq("id", profileId)
      .maybeSingle();
    if (error || !data) return null;
    return await statusFor(admin, data as ProfileRow);
  } catch (error) {
    log.error("verified.load_failed", { error });
    return null;
  }
}

export type PublicVerified = {
  fullName: string;
  avatarUrl: string | null;
  slug: string;
  status: VerifiedStatus;
};

/** The public badge page and image: by the creator's shareable slug. Null for an unknown slug or a non-creator. */
export async function loadVerifiedBySlug(slug: string): Promise<PublicVerified | null> {
  if (!isSlug(slug)) return null;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .select("id, role, account_status, banned_at, full_name, avatar_url, shareable_slug")
      .eq("shareable_slug", slug)
      .eq("role", "creator")
      .maybeSingle();
    if (error || !data) return null;
    const profile = data as ProfileRow;
    const status = await statusFor(admin, profile);
    // A banned or closed account has no public page at all, like /p/<slug>.
    if (status.missing.includes("account")) return null;
    return { fullName: profile.full_name, avatarUrl: profile.avatar_url, slug, status };
  } catch (error) {
    log.error("verified.load_failed", { error });
    return null;
  }
}

/** Which of these creators are verified right now (Discover cards). Empty on any error. */
export async function loadVerifiedSet(creatorIds: string[]): Promise<Set<string>> {
  const ids = [...new Set(creatorIds)].slice(0, 200);
  if (ids.length === 0) return new Set();
  try {
    const admin = createAdminClient();
    const [profiles, cases, kits] = await Promise.all([
      admin.from("profiles").select("id, role, account_status, banned_at").in("id", ids),
      admin
        .from("verification_cases")
        .select("profile_id, reviewed_at")
        .in("profile_id", ids)
        .eq("kind", "creator_kyc")
        .eq("status", "approved")
        .not("reviewed_at", "is", null),
      admin.from("media_kits").select("creator_id, platform, youtube_stats_synced_at, stats_synced_at").in("creator_id", ids),
    ]);
    if (profiles.error || cases.error || kits.error) {
      log.error("verified.read_failed", { error: profiles.error ?? cases.error ?? kits.error });
      return new Set();
    }
    const reviewed = new Map<string, string>();
    for (const c of (cases.data ?? []) as { profile_id: string; reviewed_at: string }[]) {
      if (!reviewed.has(c.profile_id) || c.reviewed_at > (reviewed.get(c.profile_id) as string)) reviewed.set(c.profile_id, c.reviewed_at);
    }
    const kitRows = (kits.data ?? []) as { creator_id: string; platform: string; youtube_stats_synced_at: string | null; stats_synced_at: string | null }[];
    const now = new Date();
    const out = new Set<string>();
    for (const p of (profiles.data ?? []) as { id: string; role: string | null; account_status?: string | null; banned_at: string | null }[]) {
      const status = verifiedStatus(
        {
          role: p.role,
          accountStatus: p.account_status ?? "active",
          bannedAt: p.banned_at,
          identityReviewedAt: reviewed.get(p.id) ?? null,
          kits: kitRows.filter((k) => k.creator_id === p.id).map((k) => ({ platform: k.platform, syncedAt: kitSyncedAt(k) })),
        },
        now,
      );
      if (status.verified) out.add(p.id);
    }
    return out;
  } catch (error) {
    log.error("verified.load_failed", { error });
    return new Set();
  }
}
