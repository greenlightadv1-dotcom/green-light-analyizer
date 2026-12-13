import "server-only";

import { accountConnectAvailable, verificationAvailability } from "@/lib/media-kit/platforms";
import { oauthConfigured } from "@/lib/oauth/config";
import { credentials } from "@/lib/connect/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

/**
 * A creator's application must include one platform account connected through
 * the platform's own sign-in (owner request, 2026-12-13): it proves the
 * channel is theirs, which a typed handle cannot. Only platforms whose
 * connection works in this deployment are offered.
 */

import type { ConnectOption, ProofPlatform } from "./connect-step";
export type { ConnectOption, ProofPlatform };

export function connectablePlatforms(): ProofPlatform[] {
  const out: ProofPlatform[] = [];
  if (verificationAvailability("youtube") === "available" && oauthConfigured().youtube) out.push("youtube");
  for (const p of ["kick", "tiktok", "twitch"] as const) if (accountConnectAvailable(p) && credentials(p)) out.push(p);
  return out;
}

export function startUrlFor(platform: ProofPlatform): string {
  return platform === "youtube" ? "/api/oauth/youtube/start" : `/api/connect/${platform}/start`;
}

/** What the connect step shows, and how many are connected. */
export async function platformProof(profileId: string): Promise<{ options: ConnectOption[]; connected: number }> {
  const platforms = connectablePlatforms();
  const service = createAdminClient();
  const [{ data: conns, error }, { data: kits }] = await Promise.all([
    service.from("oauth_connections").select("platform").eq("creator_id", profileId),
    service.from("media_kits").select("platform, platform_handle").eq("creator_id", profileId),
  ]);
  if (error) log.error("verification.proof_lookup_failed", { error });
  const connectedSet = new Set((conns ?? []).map((c) => String(c.platform)));
  const handles = new Map((kits ?? []).map((k) => [String(k.platform), (k.platform_handle as string | null) ?? null]));
  const options = platforms.map((p) => ({ platform: p, startUrl: startUrlFor(p), connected: connectedSet.has(p), handle: handles.get(p) ?? null }));
  // A connection made on a platform that is switched off later still counts.
  const connected = [...connectedSet].filter((p) => ["youtube", "kick", "tiktok", "twitch"].includes(p)).length;
  return { options, connected };
}
