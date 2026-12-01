import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { fallbackContentIdea, generateContentIdea } from "@/lib/ai/content-idea";
import { pushToProfile } from "@/lib/push/notify";
import { dailySuggestionCopy } from "@/lib/push/copy";

/**
 * Daily content-idea push (§25 follow-up, the third of the three notifications).
 *
 * Only creators who have a push subscription are considered, so an AI call is
 * spent per *engaged* creator, never per account. Each creator gets one short
 * idea built from their media-kit niche in their own language, with a tight
 * per-call AI budget so one stalled model call can't starve the run; when the
 * budget is gone, or the engine is unreachable, the deterministic fallback
 * still delivers a nudge (content-idea.ts).
 *
 * Called by Vercel Cron (vercel.json) with `Authorization: Bearer
 * $CRON_SECRET`; refuses every request when CRON_SECRET is unset. Excluded from
 * the session proxy like the other cron routes.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_CREATORS = 200;
const OVERALL_BUDGET_MS = 50_000;
const PER_IDEA_AI_MS = 8_000;

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const started = Date.now();
  const admin = createAdminClient();

  // Who to notify: distinct profiles with at least one push subscription.
  const { data: subs } = await admin.from("push_subscriptions").select("profile_id");
  const ids = [...new Set((subs ?? []).map((s) => s.profile_id as string))];
  if (ids.length === 0) return NextResponse.json({ processed: 0, pushed: 0 });

  const { data: profs } = await admin
    .from("profiles")
    .select("id, role, primary_language, account_status")
    .in("id", ids);
  const creators = (profs ?? [])
    .filter((p) => p.role === "creator" && (p.account_status ?? "active") === "active")
    .slice(0, MAX_CREATORS);

  let pushed = 0;
  for (const creator of creators) {
    const elapsed = Date.now() - started;
    if (elapsed > OVERALL_BUDGET_MS) break;

    const { data: kit } = await admin
      .from("media_kits")
      .select("content_category, content_language")
      .eq("creator_id", creator.id)
      .order("last_synced_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const language = creator.primary_language ?? kit?.content_language ?? null;
    const remaining = OVERALL_BUDGET_MS - (Date.now() - started);
    const idea =
      remaining > PER_IDEA_AI_MS + 2_000
        ? await generateContentIdea(kit?.content_category ?? null, language, Date.now() + PER_IDEA_AI_MS)
        : fallbackContentIdea(language);

    await pushToProfile(creator.id, (lang) => ({
      ...dailySuggestionCopy(lang, idea),
      url: "/content",
      tag: "daily-suggestion",
    }));
    pushed++;
  }

  log.info("cron.daily_suggestions", { processed: creators.length, pushed });
  return NextResponse.json({ processed: creators.length, pushed });
}
