import { NextResponse } from "next/server";
import { appleAuthorizeUrl, googleAuthorizeUrl, isFederatedProvider, isSignupJourney, newNonce, safeNext, signFederatedState, type FederatedState } from "@/lib/auth/federated-core";
import { federatedClientId, federatedProviders, federatedRedirectUri, stateSecret } from "@/lib/auth/federated";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";

/** Cookie binding the round trip to this browser (the ID token must carry the same nonce). */
const NONCE_COOKIE = "gl_fn";

/**
 * Step 1 of "Continue with Google / Apple" (sign in, or Get Started's first
 * step). Signs a 10-minute state naming the provider and the intent, keeps
 * its nonce in an httpOnly cookie, and sends the browser to the provider.
 * Only fixed same-origin paths are ever redirected to on failure.
 */
export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const url = new URL(request.url);
  const intent = url.searchParams.get("intent") === "signup" ? "signup" : "signin";
  const journey = url.searchParams.get("journey");
  const back = intent === "signup" && isSignupJourney(journey) ? `/get-started/${journey}` : "/login";

  if (!isFederatedProvider(provider) || !isSupabaseConfigured() || !federatedProviders().includes(provider)) {
    return NextResponse.redirect(new URL(`${back}?error=unavailable`, url.origin));
  }
  if (intent === "signup" && !isSignupJourney(journey)) {
    return NextResponse.redirect(new URL("/get-started", url.origin));
  }
  // Get Started needs the Terms and Privacy box ticked first (2026-12-23).
  if (intent === "signup" && url.searchParams.get("consent") !== "1") {
    return NextResponse.redirect(new URL(`${back}?error=consent`, url.origin));
  }

  const nonce = newNonce();
  const payload: FederatedState = {
    p: provider,
    i: intent,
    ...(intent === "signup" && isSignupJourney(journey) ? { j: journey, c: 1 as const } : { n: safeNext(url.searchParams.get("next")) }),
    nonce,
    ts: Date.now(),
  };
  const state = signFederatedState(payload, stateSecret());
  const args = { clientId: federatedClientId(provider), redirectUri: federatedRedirectUri(provider), state, nonce };
  const res = NextResponse.redirect(provider === "google" ? googleAuthorizeUrl(args) : appleAuthorizeUrl(args));
  res.cookies.set(NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: true,
    // Apple answers with a cross-site POST, which a Lax cookie would not ride on.
    sameSite: provider === "apple" ? "none" : "lax",
    path: "/auth/federated",
    maxAge: 600,
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
