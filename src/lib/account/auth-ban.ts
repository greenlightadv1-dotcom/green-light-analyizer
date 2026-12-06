import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { log } from "@/lib/log";

/**
 * Mirror a profile ban onto the Supabase Auth user. profiles.banned_at alone
 * is enforced only by the app, so a banned person's refresh token kept
 * working; ban_duration stops token refresh (an access token still lives out
 * its short expiry). Best effort: the profile ban is the authority and the
 * app gates still hold if this fails, so a failure is logged, not thrown.
 */
export async function setAuthBan(service: SupabaseClient, profileId: string, banned: boolean): Promise<boolean> {
  const { error } = await service.auth.admin.updateUserById(profileId, { ban_duration: banned ? "876000h" : "none" });
  if (error) {
    log.error("auth_ban.failed", { profile_id: profileId, banned, error });
    return false;
  }
  return true;
}
