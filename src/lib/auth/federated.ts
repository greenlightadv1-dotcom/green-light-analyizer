import "server-only";

import { FREE_MONTH_OFFER_METADATA } from "@/lib/ui/free-month-offer";
import { generateInboundAlias } from "@/lib/alias";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { escapeLikePattern } from "@/lib/supabase/like";
import { JOURNEY_KIND } from "@/lib/verification/application";
import type { Journey } from "@/lib/access-requests";
import { roleForJourney } from "@/lib/access-requests";
import { appleClientSecret, decodeJwtPayload, enabledProviders, type FederatedProvider } from "./federated-core";
import { federatedMark, sessionIdFromAccessToken } from "./session-guards";

/** The providers switched on in this deployment (see enabledProviders). */
export function federatedProviders(): FederatedProvider[] {
  const e = process.env;
  return enabledProviders({
    AUTH_PROVIDERS: e.AUTH_PROVIDERS,
    GOOGLE_OAUTH_CLIENT_ID: e.GOOGLE_OAUTH_CLIENT_ID,
    GOOGLE_OAUTH_CLIENT_SECRET: e.GOOGLE_OAUTH_CLIENT_SECRET,
    APPLE_CLIENT_ID: e.APPLE_CLIENT_ID,
    APPLE_TEAM_ID: e.APPLE_TEAM_ID,
    APPLE_KEY_ID: e.APPLE_KEY_ID,
    APPLE_PRIVATE_KEY: e.APPLE_PRIVATE_KEY,
    NEXT_PUBLIC_APP_URL: e.NEXT_PUBLIC_APP_URL,
  });
}

export function federatedRedirectUri(provider: FederatedProvider): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "");
  return `${base}/auth/federated/${provider}/callback`;
}

export function federatedClientId(provider: FederatedProvider): string {
  return (provider === "google" ? process.env.GOOGLE_OAUTH_CLIENT_ID : process.env.APPLE_CLIENT_ID) ?? "";
}

export function stateSecret(): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set — cannot sign the sign-in state.");
  return key;
}

/** Exchanges the authorization code for the provider's ID token, or null. */
export async function exchangeForIdToken(provider: FederatedProvider, code: string): Promise<Record<string, unknown> | null> {
  const clientId = federatedClientId(provider);
  const body = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: federatedRedirectUri(provider), client_id: clientId });
  let url: string;
  if (provider === "google") {
    url = "https://oauth2.googleapis.com/token";
    body.set("client_secret", process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? "");
  } else {
    url = "https://appleid.apple.com/auth/token";
    try {
      body.set(
        "client_secret",
        appleClientSecret({
          teamId: process.env.APPLE_TEAM_ID ?? "",
          keyId: process.env.APPLE_KEY_ID ?? "",
          clientId,
          privateKeyPem: process.env.APPLE_PRIVATE_KEY ?? "",
        }),
      );
    } catch (error) {
      log.error("federated.apple_secret_failed", { error });
      return null;
    }
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      log.warn("federated.token_exchange_failed", { provider, status: res.status });
      return null;
    }
    const json = (await res.json()) as { id_token?: unknown };
    return decodeJwtPayload(json.id_token);
  } catch (error) {
    log.warn("federated.token_exchange_error", { provider, error });
    return null;
  }
}

export type ExistingAccount = { id: string };

/** The Green Light account that owns this address, if any. */
export async function accountForEmail(email: string): Promise<ExistingAccount | null | "error"> {
  const service = createAdminClient();
  const { data, error } = await service.from("profiles").select("id").ilike("primary_email", escapeLikePattern(email)).limit(2);
  if (error) {
    log.error("federated.lookup_failed", { error });
    return "error";
  }
  if (!data || data.length !== 1) return data && data.length > 1 ? "error" : null;
  return { id: data[0].id };
}

/**
 * Get Started through Google or Apple: the same pending account and
 * verification case the email form creates (app/get-started/actions.ts), with
 * no password and with the address already verified by the provider. The
 * account stays `pending_verification` until a reviewer approves its case;
 * public sign-up stays off (the service role creates the user).
 */
export async function createPendingAccount({
  email,
  fullName,
  journey,
  provider,
  subject,
  freeMonthOffer = false,
}: {
  email: string;
  fullName: string | null;
  journey: Journey;
  provider: FederatedProvider;
  subject: string;
  /** The browser pressed Apply on the landing's free-month offer (creators only). */
  freeMonthOffer?: boolean;
}): Promise<{ ok: true; userId: string } | { ok: false; code: "taken" | "unavailable" }> {
  const service = createAdminClient();
  const role = roleForJourney(journey);
  const name = (fullName ?? email.split("@")[0]).slice(0, 120);
  const { data: created, error: createError } = await service.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: name },
    // Which provider account proved the address (service-role writable only).
    app_metadata: {
      federated: { [provider]: subject },
      ...(freeMonthOffer && role === "creator" ? FREE_MONTH_OFFER_METADATA : {}),
    },
  });
  if (createError || !created?.user) {
    if (createError && /already|registered|exists/i.test(createError.message)) return { ok: false, code: "taken" };
    log.error("federated.create_user_failed", { error: createError });
    return { ok: false, code: "unavailable" };
  }
  const userId = created.user.id;
  const now = new Date().toISOString();
  const { error: profileError } = await service.from("profiles").insert({
    id: userId,
    full_name: name,
    role,
    region: "MENA",
    subscription_plan: "Starter",
    inbound_alias: role === "creator" ? generateInboundAlias(name) : null,
    primary_email: email,
    must_change_password: false,
    account_status: "pending_verification",
    // Google or Apple verified this address; no emailed code is needed.
    email_verified_at: now,
  });
  if (profileError) {
    log.error("federated.profile_failed", { error: profileError, journey });
    await service.auth.admin.deleteUser(userId);
    return { ok: false, code: "unavailable" };
  }
  const kind = JOURNEY_KIND[journey];
  const { data: opened, error: caseError } = await service
    .from("verification_cases")
    .insert({ profile_id: userId, kind, details: {} })
    .select("id")
    .single();
  if (caseError || !opened) {
    log.error("federated.case_failed", { error: caseError, journey });
    await service.from("profiles").delete().eq("id", userId);
    await service.auth.admin.deleteUser(userId);
    return { ok: false, code: "unavailable" };
  }
  await service.from("verification_events").insert({ case_id: opened.id, actor_id: userId, event: "created" });
  log.info("federated.signup_created", { journey, provider });
  return { ok: true, userId };
}

/** Records which provider account signed in (best effort, for the audit trail). */
export async function rememberIdentity(userId: string, provider: FederatedProvider, subject: string): Promise<void> {
  const service = createAdminClient();
  const { data, error } = await service.auth.admin.getUserById(userId);
  if (error || !data?.user) return;
  const federated = { ...((data.user.app_metadata?.federated as Record<string, string> | undefined) ?? {}) };
  if (federated[provider] === subject) return;
  if (federated[provider] && federated[provider] !== subject) {
    // The same address now comes from a different provider account (for
    // example a new Google account on a recycled address). Logged, not blocked:
    // the provider verified the address either way.
    log.warn("federated.subject_changed", { provider });
  }
  federated[provider] = subject;
  await service.auth.admin.updateUserById(userId, { app_metadata: { ...data.user.app_metadata, federated } });
}

/**
 * Opens a Supabase session for an existing account without a password: the
 * server asks Supabase for a one-time sign-in link and redeems it at once, so
 * nothing is emailed. Returns the cookie value that marks this session as a
 * sign-in (session-guards.ts), or null on failure.
 */
export async function openSession(email: string): Promise<string | null> {
  const service = createAdminClient();
  const { data, error } = await service.auth.admin.generateLink({ type: "magiclink", email });
  const hashed = data?.properties?.hashed_token;
  if (error || !hashed) {
    log.error("federated.link_failed", { error });
    return null;
  }
  const supabase = await createClient();
  const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({ token_hash: hashed, type: "magiclink" });
  const token = verified?.session?.access_token;
  const sessionId = sessionIdFromAccessToken(token);
  if (verifyError || !sessionId) {
    log.error("federated.session_failed", { error: verifyError });
    return null;
  }
  return federatedMark(sessionId, stateSecret());
}
