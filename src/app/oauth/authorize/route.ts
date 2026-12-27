import { NextResponse } from "next/server";
import { PENDING_COOKIE, PENDING_TTL_SECONDS, checkAuthorizeRequest, redirectWith, signPending } from "@/lib/mcp/oauth-core";
import { clientKey, serverOrigins } from "@/lib/mcp/oauth-server";

/**
 * Start of the Claude connector's sign-in (§44). Checks the request, keeps it
 * in a short signed cookie, then sends the person to /oauth/consent, which
 * asks them to sign in to Green Light first if they are not. An unknown
 * client or return address is shown on the consent page and never redirected
 * to, so a forged link cannot bounce a person anywhere.
 */
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const url = new URL(request.url);
  const key = clientKey();
  const consent = new URL("/oauth/consent", url.origin);
  if (!key) {
    consent.searchParams.set("problem", "not_configured");
    return NextResponse.redirect(consent, 303);
  }
  const check = checkAuthorizeRequest(url.searchParams, key, serverOrigins());
  if (!check.ok) {
    if (check.redirect) return NextResponse.redirect(redirectWith(check.redirect, { error: check.error, error_description: check.description, state: check.state }), 303);
    consent.searchParams.set("problem", check.error);
    return NextResponse.redirect(consent, 303);
  }
  const response = NextResponse.redirect(consent, 303);
  response.cookies.set(PENDING_COOKIE, signPending(key, check.request), {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/oauth",
    maxAge: PENDING_TTL_SECONDS,
  });
  return response;
}
