import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { log } from "@/lib/log";
import { snapshotAll } from "@/lib/g-room/server";

/**
 * G room (0067, CLAUDE.md §54): once a day, today's view count of each recent
 * TikTok and Twitch upload, so "your last video against your usual range"
 * fills in for those platforms. Deletes stored points older than 60 days.
 * Scheduled in vercel.json; needs CRON_SECRET like the others.
 */
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const result = await snapshotAll(Date.now() + 50_000);
  log.info("g_room.snapshot_run", result);
  return NextResponse.json({ ok: true, ...result });
}
