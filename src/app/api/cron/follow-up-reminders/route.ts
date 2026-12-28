import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushToProfile } from "@/lib/push/notify";
import { followUpReminderCopy } from "@/lib/push/copy";
import { loadReminders } from "@/lib/reminders/server";
import { pushToday } from "@/lib/reminders/rules";

/**
 * Morning follow-up reminders (v0.1.2, owner's release plan, 19 January 2027).
 *
 * 1. Settles the deal contract's working-day deadlines on every active
 *    collaboration (collab_apply_deadlines, 0062): a draft the company did not
 *    answer in 3 working days counts as approved, a transfer the creator did
 *    not answer in 3 counts as received. Until now this only happened when
 *    someone opened the collaboration, so a creator whose company went quiet
 *    could be left waiting. Each settled step writes its own in-app
 *    notification through 0062's history trigger.
 * 2. Sends one Web Push per person who has notifications on and has something
 *    worth a push today (reminders/rules.ts pushToday): a count, no details.
 *
 * Called by Vercel Cron (vercel.json) with `Authorization: Bearer
 * $CRON_SECRET`; refuses every request when CRON_SECRET is unset. Excluded
 * from the session proxy like the other cron routes (api/cron/).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_COLLABS = 500;
const MAX_PEOPLE = 500;
const BUDGET_MS = 50_000;

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const started = Date.now();
  const admin = createAdminClient();
  const now = new Date();

  let settled = 0;
  let deadlineErrors = 0;
  const { data: active, error: activeError } = await admin.from("collaborations").select("id").eq("status", "active").limit(MAX_COLLABS);
  if (activeError) log.error("cron.reminders.collabs_failed", { error: activeError });
  for (const c of active ?? []) {
    if (Date.now() - started > BUDGET_MS / 2) break;
    const { data, error } = await admin.rpc("collab_apply_deadlines", { p_collab: c.id });
    if (error) deadlineErrors += 1;
    else settled += Number(data ?? 0);
  }

  let pushed = 0;
  let people = 0;
  const { data: subs, error: subsError } = await admin.from("push_subscriptions").select("profile_id").limit(5000);
  if (subsError) log.error("cron.reminders.subs_failed", { error: subsError });
  const ids = [...new Set((subs ?? []).map((s) => s.profile_id as string))].slice(0, MAX_PEOPLE);
  for (const id of ids) {
    if (Date.now() - started > BUDGET_MS) break;
    people += 1;
    const items = (await loadReminders(admin, id, now)).filter((r) => pushToday(r, now));
    if (items.length === 0) continue;
    await pushToProfile(id, (lang) => ({ ...followUpReminderCopy(lang, items.length), url: "/dashboard", tag: "follow-up" }));
    pushed += 1;
  }

  log.info("cron.reminders.done", { settled, deadlineErrors, people, pushed, ms: Date.now() - started });
  return NextResponse.json({ ok: true, settled, deadlineErrors, people, pushed });
}
