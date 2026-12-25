import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/session";
import { isPreviewBlockedRequest } from "@/lib/preview-guard";

export async function proxy(request: NextRequest) {
  // A Vercel preview never writes (lib/preview-guard.ts): it may share
  // production's database while running code production's schema lacks.
  if (isPreviewBlockedRequest(request.method, request.nextUrl.pathname)) {
    return NextResponse.json({ error: "preview_read_only" }, { status: 503 });
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Everything except static assets, image files, and inbound webhooks.
     *
     * api/webhooks/ MUST stay excluded. A webhook carries no session, so the
     * guard would redirect it to /login — and because the caller follows
     * redirects, the provider sees a cheerful 200 for a delivery that was
     * never processed. Silent data loss that looks like success.
     *
     * /preview is excluded too: it is the configuration-free UI preview, which
     * renders mock data outside the auth gate and must not be redirected into
     * a login it has no credentials for.
     *
     * api/dev/ is the local-only harness (see api/dev/send-test): curl has no
     * session cookie, so the guard would bounce it to /login and the harness
     * would report a cheerful 200 for a request that never ran. The routes
     * under it 404 outright when NODE_ENV is production, so nothing is
     * reachable there in a deployment.
     *
     * api/cron/ is the same case: Vercel Cron carries no session. Each cron
     * route authenticates itself with CRON_SECRET and refuses every request
     * when it is unset (lib/cron-auth.ts).
     *
     * .txt files in public/ (platform site-verification files such as TikTok's
     * URL-prefix signature) must reach a signed-out verifier unredirected.
     *
     * landing/ is the public landing page's static script (public/landing/,
     * see components/landing/redesign). Behind the guard, a signed-out visitor
     * got the login page instead of the script, so the page never came alive.
     *
     * ocr/ and ort/ are the analyzer's on-device screenshot reader: its models
     * and the WebAssembly runtime (lib/ocr/read-image.ts). Static files with
     * nothing private in them; behind the guard each one cost a session
     * refresh, and the /preview analyzer got the login page instead.
     *
     * Auth route handlers are intentionally NOT excluded: the guard treats
     * /auth/* as public itself, so the session still refreshes on those.
     */
    "/((?!_next/static|_next/image|favicon.ico|branding/|landing/|ocr/|ort/|api/webhooks/|api/cron/|api/dev/|preview|sw.js|manifest.webmanifest|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt)$).*)",
  ],
};
