import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { log } from "@/lib/log";
import { newsEnabled } from "@/lib/news/sources";
import { refreshNews } from "@/lib/news/refresh";

/**
 * Daily news refresh (0037, 0065; CLAUDE.md §51): official feeds, then GDELT
 * for every niche a creator follows. Scheduled in vercel.json, so it runs by
 * itself once a day. Needs CRON_SECRET (Vercel sends it); NEWS_MONITORING_ENABLED=0
 * switches it off. An admin can also refresh by hand at /admin/news.
 */
// Fluid compute (on for this project) allows up to 300 s; GDELT is slow, so the run gets most of it.
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!newsEnabled()) return NextResponse.json({ ok: true, enabled: false });
  const results = await refreshNews({ deadlineAt: Date.now() + 280_000 });
  log.info("news.refresh_run", { sources: results.length, stored: results.reduce((s, r) => s + r.stored, 0) });
  return NextResponse.json({ ok: true, enabled: true, results });
}
