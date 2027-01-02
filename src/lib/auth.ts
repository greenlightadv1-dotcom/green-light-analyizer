import "server-only";

import { redirect, unstable_rethrow } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { log } from "@/lib/log";
import { canUseCreatorFeatures } from "@/lib/access";
import { isCreatorLocked } from "@/lib/subscription";
import type { PaidToolPath } from "@/lib/billing/free-tier";
import { ACCEPT_TERMS_PATH, needsConsent } from "@/lib/terms-consent";
import type { Database, Role } from "@/lib/types/database";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

/**
 * The session's user + profile, or a redirect to /login.
 *
 * The middleware already guards these routes; this re-checks on the server for
 * every render so a page can never be built for an unauthenticated caller even
 * if the matcher is later changed.
 */
export async function requireProfile(): Promise<Profile> {
  const profile = await requireAnyStatusProfile();
  // 0032: a self-registered account is usable only after an admin approves
  // its verification. Until then (and after a rejection) the only signed-in
  // page is /verification. A database without 0032 has no account_status,
  // which reads as active, so admin-created accounts are never affected.
  if (profile.account_status && profile.account_status !== "active") redirect("/verification");
  // Defence in depth: the proxy matcher skips extension-suffixed paths, so the
  // forced first-login password change is re-enforced here (loadApiSession does
  // the same for API routes).
  if (profile.must_change_password) redirect("/set-password");
  // Owner decision (2027-01-02): the subscription no longer locks the whole
  // product. The offer analyzer, deal rooms, media kit and deals are free for
  // every approved creator; only the daily content tools (lib/billing/
  // free-tier.ts PAID_TOOL_PATHS) need it, through requireToolUnlocked().
  return profile;
}

/**
 * A page of one of the daily content tools (G room, Content plan, Ideas board,
 * My style), called with the profile the page already loaded: redirects a
 * creator without an active subscription to /subscribe, which says which tool
 * needs it. Companies and admins are never locked, and each page still checks
 * its own role first. /subscribe sits outside (app) and uses
 * requireAnyStatusProfile, so this cannot loop.
 */
export function requireToolUnlocked(profile: Pick<Profile, "role" | "subscription_expires_at">, tool: PaidToolPath): void {
  if (isCreatorLocked(profile)) redirect(`/subscribe?tool=${encodeURIComponent(tool)}`);
}

/**
 * Platform connections (2026-12-13): an active account, through every gate of
 * requireProfile(), or a creator account still applying. Connecting a platform
 * is one of the application's steps (it proves the channel is theirs), so a
 * pending creator may start and finish a connection, and nothing else.
 */
export async function requireConnectingProfile(): Promise<Profile> {
  const profile = await requireAnyStatusProfile();
  if (profile.account_status === "pending_verification" && profile.role === "creator" && !profile.must_change_password) return profile;
  return requireProfile();
}

/** Where a connection returns to: the application while applying, else the Media Kit. */
export function connectionHome(profile: Pick<Profile, "account_status">): "/verification" | "/media-kit" {
  return profile.account_status === "pending_verification" ? "/verification" : "/media-kit";
}

/**
 * The signed-in profile whatever its account_status (still refusing banned
 * accounts). Only the verification flow uses this; everything else goes
 * through requireProfile().
 */
export async function requireAnyStatusProfile(): Promise<Profile> {
  // Every route under (app) reaches this via its layout, unconditionally — so
  // a missing or broken Supabase config would otherwise 500 the whole product
  // rather than the specific integration that's degraded. The root page
  // already sends a visitor to /preview/dashboard for the same condition;
  // do the same for anyone who lands on an (app) route directly.
  if (!isSupabaseConfigured()) redirect("/preview/dashboard");

  // redirect() unwinds by throwing, so no redirect() call belongs inside this
  // try — a plain catch below would misroute it to /preview/dashboard instead
  // of wherever it was actually headed. Only collect data here; every
  // decision on what to do with it happens after the try/catch.
  let user: User | null = null;
  let profile: Profile | null = null;
  try {
    const supabase = await createClient();
    const userResult = await supabase.auth.getUser();
    user = userResult.data.user;

    if (user) {
      const profileResult = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      profile = profileResult.data;
    }
  } catch (error) {
    // cookies() throws a framework-internal signal during static-generation
    // probing (and redirect()/notFound() do too, by design, elsewhere) — none
    // of that is a real Supabase failure, so let Next.js handle it rather
    // than misreport it as one.
    unstable_rethrow(error);

    // A genuine reachability problem (project paused, DNS, TLS, transient
    // outage) is not this request's fault. Send the visitor to the same
    // fallback as an unconfigured deployment rather than a raw 500 — it is
    // clearly labelled as a preview and holds no real data, so there is
    // nothing to leak.
    log.error("auth.profile_lookup_failed", { error });
    redirect("/preview/dashboard");
  }

  if (!user) redirect("/login");

  if (!profile) {
    // Authenticated but no profile row: the admin-created account is
    // incomplete. Don't guess a role — drop the session and send them back.
    redirect("/login?error=incomplete-account");
  }

  // §6, §12: off-platform contact exchange is a permanent ban. Enforced here
  // rather than in the proxy so it costs nothing extra — the profile row is
  // already being read — and so it holds on every authenticated render.
  if (profile.banned_at) redirect("/suspended");

  // Terms and Privacy consent (2026-12-23): an account that has not accepted
  // the current versions is asked once, before anything else in the product.
  // Inert until migration 0057 adds the columns (needsConsent).
  if (needsConsent(profile)) redirect(ACCEPT_TERMS_PATH);

  // Unified Creator Plan: a stored plan or its end date no longer decides
  // what anyone may use, so an expired subscription_expires_at is left as
  // the historical record it is. This used to rewrite an expired paid plan
  // to Starter on the next request; that write is retired rather than kept
  // as a no-op, so stored plan values are never changed behind anyone's back.

  return profile;
}

/**
 * A page that only creators (and admins) may render — the Media Kit. Anyone
 * else is sent to their dashboard, the same refusal requireRole() gives.
 * Hiding the nav link is not authorization; this is.
 */
export async function requireCreatorFeatures(): Promise<Profile> {
  const profile = await requireProfile();
  if (!canUseCreatorFeatures(profile.role)) redirect("/dashboard");
  return profile;
}

export async function requireRole(...roles: Role[]): Promise<Profile> {
  const profile = await requireProfile();
  if (!roles.includes(profile.role)) redirect("/dashboard");
  return profile;
}
