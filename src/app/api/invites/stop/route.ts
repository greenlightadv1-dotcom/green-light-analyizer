import { NextResponse, type NextRequest } from "next/server";
import { readStopToken } from "@/lib/invites/tokens";
import { inviteKey, recordInviteOptOut } from "@/lib/invites/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * One-click unsubscribe (RFC 8058) for "invite to join" emails: the mail
 * provider POSTs here when the reader presses its own "Unsubscribe". The
 * token names the address and can't be forged (lib/invites/rules.ts).
 */
export async function POST(request: NextRequest) {
  const k = inviteKey();
  const hash = k ? readStopToken(request.nextUrl.searchParams.get("t"), k) : null;
  if (!hash) return NextResponse.json({ error: "invalid link" }, { status: 400 });
  const ok = await recordInviteOptOut(hash);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "try again later" }, { status: 503 });
}

/** A person who opens the address in a browser gets the page with the button. */
export async function GET(request: NextRequest) {
  const url = new URL("/invite/stop", request.nextUrl.origin);
  const t = request.nextUrl.searchParams.get("t");
  if (t) url.searchParams.set("t", t);
  return NextResponse.redirect(url, 303);
}
