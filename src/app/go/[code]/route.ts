import { NextResponse, type NextRequest } from "next/server";
import { CODE_PATTERN, clickDay, isCountableVisit } from "@/lib/campaign/report";
import { recordClick, resolveCode, visitorDay } from "@/lib/campaign/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * A creator's campaign tracking link (0059): greenlightadvs.com/go/<code>.
 * Public. Sends the visitor to the company's page and counts one click per
 * visitor per link per day; link previews and bots are sent on but not
 * counted. The visitor is a keyed daily hash, so no IP or browser string is
 * stored. An unknown code, or a campaign with no page set, is a 404.
 */
async function handle(request: NextRequest, code: string) {
  if (!CODE_PATTERN.test(code)) return new NextResponse("Not found", { status: 404 });
  const link = await resolveCode(code);
  if (!link) return new NextResponse("Not found", { status: 404 });

  const ua = request.headers.get("user-agent");
  if (isCountableVisit(ua, request.method)) {
    const ip = (request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unknown").split(",")[0].trim();
    const day = clickDay(new Date());
    const visitor = visitorDay(day, ip, ua ?? "");
    if (visitor) await recordClick(link.linkId, visitor, day);
  }

  const response = NextResponse.redirect(link.destination, 302);
  response.headers.set("cache-control", "no-store");
  response.headers.set("referrer-policy", "no-referrer-when-downgrade");
  response.headers.set("x-robots-tag", "noindex");
  return response;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  return handle(request, (await params).code);
}

export async function HEAD(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  return handle(request, (await params).code);
}
