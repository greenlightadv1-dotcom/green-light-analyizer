import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { appleNameFromPost, checkIdToken, isFederatedProvider, nonceMatches, readFederatedState, safeNext, type FederatedError, type FederatedProvider } from "@/lib/auth/federated-core";
import { accountForEmail, createPendingAccount, exchangeForIdToken, federatedClientId, federatedProviders, openSession, rememberIdentity, stateSecret } from "@/lib/auth/federated";
import { FEDERATED_MARK_COOKIE } from "@/lib/auth/session-guards";
import { clientKey } from "@/lib/client-key";
import { recordTermsAcceptance } from "@/lib/terms-consent-server";
import { log } from "@/lib/log";
import { consumeRateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { FREE_MONTH_OFFER_COOKIE, isFreeMonthOfferCookie } from "@/lib/ui/free-month-offer";

const NONCE_COOKIE = "gl_fn";

/**
 * Step 2 of "Continue with Google / Apple". Google answers with a GET, Apple
 * with a form POST; both land here.
 *
 * - The state must be ours, recent, and its nonce must match this browser's
 *   cookie and the ID token (no one else's sign-in can be finished here).
 * - The provider must have verified the address.
 * - Sign in: only an existing Green Light account is opened; an unknown
 *   address is sent to Get Started, never given a new account.
 * - Get Started: an unknown address gets the same pending account and
 *   verification case as the email form (rate limited per client); a known
 *   address is simply signed in.
 * - Then a session is opened (federated.ts) and marked as a sign-in. An
 *   account with two-factor on still has to pass the code page (proxy).
 */
async function handle(request: Request, providerParam: string, input: URLSearchParams) {
  const url = new URL(request.url);
  const jar = await cookies();
  const to = (path: string) => {
    const res = NextResponse.redirect(new URL(path, url.origin), 303);
    res.headers.set("Referrer-Policy", "no-referrer");
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
  if (!isFederatedProvider(providerParam) || !isSupabaseConfigured()) return to("/login?error=unavailable");
  const provider: FederatedProvider = providerParam;

  const state = readFederatedState(input.get("state"), stateSecret());
  const backTo = state?.i === "signup" && state.j ? `/get-started/${state.j}` : "/login";
  const fail = (reason: FederatedError) => {
    jar.delete({ name: NONCE_COOKIE, path: "/auth/federated" });
    return to(`${backTo}?error=${reason}`);
  };

  if (!federatedProviders().includes(provider)) return fail("unavailable");
  if (input.get("error")) return fail("denied");
  if (!state || state.p !== provider) return fail("expired");
  // A sign-up must carry the ticked Terms and Privacy box from Get Started.
  if (state.i === "signup" && state.c !== 1) return fail("consent");
  if (!nonceMatches(jar.get(NONCE_COOKIE)?.value, state.nonce)) return fail("expired");
  const code = input.get("code");
  if (!code || code.length > 2048) return fail("failed");

  const payload = await exchangeForIdToken(provider, code);
  const checked = checkIdToken(provider, payload, { clientId: federatedClientId(provider), nonce: state.nonce });
  if (!checked.ok) {
    log.warn("federated.claims_rejected", { provider, problem: checked.problem });
    return fail(checked.problem === "unverified" || checked.problem === "email" ? "blocked" : "failed");
  }
  const { sub, email } = checked.claims;
  const name = checked.claims.name ?? (provider === "apple" ? appleNameFromPost(input.get("user")) : null);

  const existing = await accountForEmail(email);
  if (existing === "error") return fail("failed");

  let created = false;
  let userId: string;
  if (!existing) {
    if (state.i !== "signup" || !state.j) return fail("no_account");
    const limit = await consumeRateLimit("access_request", await clientKey());
    if (!limit.allowed) return fail("rate_limited");
    const made = await createPendingAccount({
      email,
      fullName: name,
      journey: state.j,
      provider,
      subject: sub,
      freeMonthOffer: isFreeMonthOfferCookie(jar.get(FREE_MONTH_OFFER_COOKIE)?.value),
    });
    if (!made.ok) return fail(made.code === "taken" ? "failed" : "unavailable");
    created = true;
    userId = made.userId;
  } else {
    await rememberIdentity(existing.id, provider, sub);
    userId = existing.id;
  }
  // Get Started: the box was ticked before leaving for the provider (checked
  // above). Best effort: a failed write means the account is asked again.
  if (state.i === "signup") await recordTermsAcceptance(userId, provider === "google" ? "signup_google" : "signup_apple");

  const mark = await openSession(email);
  if (!mark) return fail("failed");
  jar.delete({ name: NONCE_COOKIE, path: "/auth/federated" });
  jar.set(FEDERATED_MARK_COOKIE, mark, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 400 });
  log.info("federated.signed_in", { provider, created });

  // A new or still-pending account continues with its verification steps; the
  // proxy and requireProfile route everyone else (two-factor, forced password
  // change, locked plan) on from the destination.
  return to(created || state.i === "signup" ? "/verification" : safeNext(state.n));
}

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  return handle(request, provider, new URL(request.url).searchParams);
}

/** Apple's form_post answer. */
export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "apple") return NextResponse.json({ error: "method_not_allowed" }, { status: 405 });
  const form = await request.formData().catch(() => null);
  const input = new URLSearchParams();
  for (const k of ["state", "code", "error", "user"]) {
    const v = form?.get(k);
    if (typeof v === "string") input.set(k, v);
  }
  return handle(request, provider, input);
}
