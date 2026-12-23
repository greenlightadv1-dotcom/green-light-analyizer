import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { firstFreeMonthEnd } from "@/lib/subscription";
import type { AdminActionType } from "@/lib/types/database";
import { FREE_MONTHS } from "./pricing";

/**
 * Give an approved creator their free first month (owner decision,
 * 2026-12-23), so the tools unlock the moment the account is approved.
 *
 * Called after a reviewer approves a creator's own verification case and
 * after an older application is activated. Best effort: the approval has
 * already happened, so a failure is logged and an admin can still activate
 * the month by hand from Admin → Users, as before.
 *
 * Granted once per account: only while subscription_expires_at has never been
 * set, and the update is a compare-and-set on that, so two approvals racing
 * (or a creator approved again after a rejection) cannot stack two months.
 * The plan is moved to Pro, the same thing an admin's manual activation
 * does, and the grant is written to admin_actions under the approving
 * reviewer (null for the activation link, which has no reviewer).
 */
export async function grantFirstFreeMonth(profileId: string, actorId: string | null): Promise<boolean> {
  try {
    const service = createAdminClient();
    const { data: profile } = await service
      .from("profiles")
      .select("role, subscription_plan, subscription_expires_at")
      .eq("id", profileId)
      .maybeSingle();
    if (!profile) return false;
    const end = firstFreeMonthEnd(profile, FREE_MONTHS);
    if (!end) return false;

    const plan = profile.subscription_plan === "Starter" || !profile.subscription_plan ? "Pro" : profile.subscription_plan;
    const { data: updated, error } = await service
      .from("profiles")
      .update({ subscription_expires_at: end, subscription_plan: plan })
      .eq("id", profileId)
      .is("subscription_expires_at", null)
      .select("id");
    if (error) {
      log.error("free_month.grant_failed", { error });
      return false;
    }
    if (!updated?.length) return false;

    const audit: { action: AdminActionType; old_value: string | null; new_value: string }[] = [
      { action: "renewal", old_value: null, new_value: end },
    ];
    if (plan !== profile.subscription_plan) audit.unshift({ action: "plan_change", old_value: profile.subscription_plan ?? null, new_value: plan });
    const { error: auditError } = await service
      .from("admin_actions")
      .insert(audit.map((row) => ({ ...row, admin_id: actorId, target_profile_id: profileId })));
    if (auditError) log.warn("free_month.audit_failed", { error: auditError });
    log.info("free_month.granted", { days: FREE_MONTHS * 30 });
    return true;
  } catch (error) {
    log.error("free_month.grant_failed", { error });
    return false;
  }
}
