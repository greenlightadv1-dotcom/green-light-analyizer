"use server";

import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import type { Role } from "@/lib/types/database";
import { pushBroadcast } from "@/lib/push/notify";
import { pushConfigured } from "@/lib/push/send";
import { fail, OK, type ActionResult } from "@/lib/ui/action-result";

const AUDIENCES = ["creator", "company", "all"] as const;
/** Where a tap on the announcement may land: an in-app path only, never a link out. */
const SAFE_URL = /^\/[a-z0-9/_-]{0,80}$/i;

/**
 * Admin only: send a manual Web Push announcement to every device of all
 * creators, all companies, or both. Separate from the automatic deal and
 * message pushes. Suspended or pending accounts are never included.
 */
export async function sendBroadcast(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireRole("admin");
  if (!pushConfigured()) return fail("adminBroadcast.notConfigured");

  const audience = String(fd.get("audience") ?? "");
  const title = String(fd.get("title") ?? "").trim().slice(0, 60);
  const body = String(fd.get("body") ?? "").trim().slice(0, 180);
  const rawUrl = String(fd.get("url") ?? "").trim();
  if (!(AUDIENCES as readonly string[]).includes(audience) || title.length < 2 || body.length < 2) {
    return fail("adminBroadcast.invalid");
  }
  const url = rawUrl === "" ? "/dashboard" : SAFE_URL.test(rawUrl) ? rawUrl : null;
  if (url === null) return fail("adminBroadcast.invalid");

  const admin = createAdminClient();
  const roles: Role[] = audience === "all" ? ["creator", "company"] : [audience as Role];
  const { data: subs, error } = await admin.from("push_subscriptions").select("profile_id");
  if (error) {
    log.error("broadcast.read_failed", { error });
    return fail("ui.errors.generic");
  }
  const subscribed = [...new Set((subs ?? []).map((s) => s.profile_id as string))];
  if (subscribed.length === 0) return fail("adminBroadcast.nobody");
  const { data: profiles, error: profilesError } = await admin
    .from("profiles")
    .select("id")
    .in("id", subscribed)
    .in("role", roles)
    .eq("account_status", "active");
  if (profilesError) {
    log.error("broadcast.profiles_failed", { error: profilesError });
    return fail("ui.errors.generic");
  }
  const ids = (profiles ?? []).map((p) => p.id as string);
  if (ids.length === 0) return fail("adminBroadcast.nobody");

  await pushBroadcast(ids, { title, body, url });
  log.info("broadcast.sent", { audience, recipients: ids.length });
  return OK;
}
