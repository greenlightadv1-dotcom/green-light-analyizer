import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { log } from "@/lib/log";
import { amrFromAccessToken, isRecoveryOnlySession, RESET_PASSWORD_PATH } from "@/lib/auth/recovery";
import { aalFromAccessToken, FEDERATED_MARK_COOKIE, isFederatedSession, needsSecondFactor, secondFactorExempt, TWO_FACTOR_PATH } from "@/lib/auth/session-guards";

/**
 * Routes reachable without a session. "/" is the public marketing landing
 * page (no self-signup — its CTA routes to Discord, §4). There is still no
 * signup route anywhere in the product.
 *
 * "/p" is a creator's shareable public profile. It exists to be sent to a
 * sponsor who has no Green Light account, so bouncing it to /login defeats
 * the entire feature — and the reason migration 0017 grants EXECUTE on
 * creator_public_profile() to `anon` in the first place.
 *
 * "/terms" and "/privacy" must be reachable signed-out both because a person
 * has to be able to read an agreement before accepting it, and because
 * Google's OAuth verification and Meta's App Review fetch the privacy URL
 * without a session.
 *
 * "/links" is the "link in bio" page: the address put in Green Light's social
 * bios, opened by people who have no account.
 *
 * The Claude connector (§46): "/mcp" is called by Claude's servers with a
 * Bearer token and no cookie, and answers 401 itself; "/.well-known" and the
 * OAuth endpoints are read and called signed-out by design; "/claude" is the
 * public setup page. "/oauth/consent" is deliberately NOT public: a signed-out
 * person is sent to /login first.
 */
const PUBLIC_PATHS = ["/", "/login", "/auth", "/p", "/links", "/terms", "/privacy", "/plans", "/how-money-works", "/deal", "/know-your-worth", "/get-started", "/register", "/apply", "/activate", "/api/applications", "/api/g/applicant", "/forgot-password", "/reset-password", "/invite/stop", "/api/invites/stop", "/go", "/claude", "/mcp", "/.well-known", "/oauth/authorize", "/oauth/register", "/oauth/token", "/oauth/revoke"];

/** Where a user with a pending forced password change is pinned (§4.2). */
export const SET_PASSWORD_PATH = "/set-password";

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/**
 * Session refresh + route guards, called from the Next proxy (src/proxy.ts).
 *
 * Two hard, server-side gates (§4, §12 — "enforce server-side, not just a UI
 * nudge"):
 *   1. No session  -> /login
 *   2. Session with app_metadata.must_change_password -> /set-password,
 *      and nothing else in the product is reachable until it is cleared.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // With no usable Supabase configuration there is no session to refresh and
  // no data to protect — the pages themselves fail on their own database
  // calls. Passing through beats throwing on every request, which would turn
  // a missing or malformed environment variable into an unreadable wall of
  // 500s. /admin/system exists to name exactly which variable is absent (once
  // it's reachable — see the same check in requireProfile()).
  if (!isSupabaseConfigured()) {
    return response;
  }

  let user: User | null;
  let recoveryOnly = false;
  let secondFactorDue = false;
  try {
    const supabase = createServerClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value),
            );
            response = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options),
            );
          },
        },
      },
    );

    // getUser() revalidates the token with Supabase Auth. Do not swap this for
    // getSession(), which trusts whatever is in the cookie.
    const result = await supabase.auth.getUser();
    user = result.data.user;
    if (user) {
      // The access token getUser() just verified; only its `amr` is read.
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      // A Google or Apple sign-in also reads as a one-time-code session; its
      // httpOnly marker (session-guards.ts) tells the two apart.
      recoveryOnly =
        isRecoveryOnlySession(amrFromAccessToken(token)) &&
        !(await isFederatedSession(request.cookies.get(FEDERATED_MARK_COOKIE)?.value, token, process.env.SUPABASE_SERVICE_ROLE_KEY));
      // getUser() returns the account's factors; the token says what this session has passed.
      secondFactorDue = needsSecondFactor(user.factors, aalFromAccessToken(token));
    }
  } catch (error) {
    // A reachability problem (project paused, DNS, TLS, transient outage) is
    // not this request's fault to fail on. Let it through unauthenticated —
    // the page's own requireProfile() call hits the same failure and decides
    // what to show, rather than every route in the product going dark because
    // Supabase had one bad moment.
    log.error("proxy.session_check_failed", { error });
    return response;
  }

  const { pathname } = request.nextUrl;

  if (!user) {
    if (isPublic(pathname)) return response;
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    // Preserve the intended destination so login can return the user to it.
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // A session opened by a recovery link (no password in its `amr`) reaches
  // nothing but the reset page until a password is set: following an emailed
  // link must never leave someone silently signed in to the product. The
  // reset action then ends every session. Checked before the forced-change
  // gate, which the reset also satisfies.
  if (recoveryOnly) {
    // On the reset page (or an /auth route) nothing else applies: the later
    // gates would bounce a forced-change account to /set-password and back.
    if (pathname === RESET_PASSWORD_PATH || pathname.startsWith("/auth/")) return response;
    const url = request.nextUrl.clone();
    url.pathname = RESET_PASSWORD_PATH;
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Two-factor (2026-12-13): an account with a verified authenticator reaches
  // nothing but the code page until this session has passed it. API calls get
  // a plain 401 rather than a redirect into an HTML page.
  if (secondFactorDue) {
    if (secondFactorExempt(pathname)) return response;
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "two_factor_required" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = TWO_FACTOR_PATH;
    url.search = "";
    if (pathname !== "/" && pathname !== "/login") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (pathname === TWO_FACTOR_PATH) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Authoritative flag: app_metadata is service-role-writable only, so a user
  // cannot clear it themselves the way they could with user_metadata.
  const mustChangePassword =
    user.app_metadata?.must_change_password === true;

  if (mustChangePassword && pathname !== SET_PASSWORD_PATH) {
    const url = request.nextUrl.clone();
    url.pathname = SET_PASSWORD_PATH;
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!mustChangePassword && pathname === SET_PASSWORD_PATH) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // A signed-in user goes straight to their dashboard, not the marketing
  // landing page or the login screen.
  if (pathname === "/" || pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
