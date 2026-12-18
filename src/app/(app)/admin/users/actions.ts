"use server";

import { setAuthBan } from "@/lib/account/auth-ban";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { OK, fail, type ActionResult } from "@/lib/ui/action-result";
import { log } from "@/lib/log";
import { generateInboundAlias } from "@/lib/alias";
import { extendExpiry } from "@/lib/subscription";
import { requireRole } from "@/lib/auth";
import { closeAccount } from "@/lib/account/close";
import { consumeRateLimit } from "@/lib/rate-limit";
import { adminDeleteRefusal } from "@/lib/deals/admin-delete";
import type {
  AdminActionType,
  Database,
  Region,
  Role,
  SubscriptionPlan,
} from "@/lib/types/database";

export type CreateUserState = {
  error: string | null;
  /** Shown once, immediately after creation. Never stored, never re-shown. */
  created: { email: string; tempPassword: string } | null;
};

const ROLES: Role[] = ["creator", "company", "admin"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REGIONS: Region[] = ["MENA", "International"];
const PLANS: SubscriptionPlan[] = ["Starter", "Pro", "Elite"];
/** Monthly / Quarterly / Yearly, per the admin renewal UI. "custom"/"none" are handled separately. */
const DURATION_PRESETS = [30, 90, 365];

/**
 * 24 random base64url characters, then one of each class Supabase Auth's
 * password policy requires (lower, upper, digit, symbol). base64url alone
 * has no symbol about half the time, and the policy also applies to admin
 * account creation.
 */
function temporaryPassword() {
  const bytes = new Uint8Array(22);
  crypto.getRandomValues(bytes);
  const pick = (set: string, b: number) => set[b % set.length];
  return (
    Buffer.from(bytes.subarray(0, 18)).toString("base64url") +
    pick("abcdefghijkmnopqrstuvwxyz", bytes[18]) +
    pick("ABCDEFGHJKLMNPQRSTUVWXYZ", bytes[19]) +
    pick("23456789", bytes[20]) +
    pick("!#$%*+-=?@^_", bytes[21])
  );
}

/**
 * Admin-only account creation — CLAUDE.md §4.1.
 *
 * This is the ONLY way an account comes into existence. There is no public
 * registration form anywhere in the product, and this action re-checks the
 * caller's role server-side rather than trusting that the page was only
 * reachable by an admin.
 */
export async function createUser(
  _prev: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  const reviewer = await requireRole("admin");

  // Optional: the Get Started application this account is created from. Only
  // a still-pending row is used; its website is the one field carried over
  // that the form itself does not show.
  const requestIdRaw = String(formData.get("request_id") ?? "");
  const requestId = UUID.test(requestIdRaw) ? requestIdRaw : null;

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = String(formData.get("role") ?? "") as Role;
  const region = String(formData.get("region") ?? "MENA") as Region;

  if (!email || !fullName) {
    return { error: "Name and email are required.", created: null };
  }
  if (!ROLES.includes(role)) {
    return { error: "Pick a valid role.", created: null };
  }
  if (!REGIONS.includes(region)) {
    return { error: "Pick a valid region.", created: null };
  }

  const admin = createAdminClient();
  let fromRequest: { website: string | null } | null = null;
  if (requestId) {
    const { data: req } = await admin
      .from("access_requests")
      .select("website, status")
      .eq("id", requestId)
      .maybeSingle();
    if (!req || req.status !== "pending") {
      return { error: "That application is no longer pending.", created: null };
    }
    // An application with a verification case is approved by a reviewer and
    // becomes an account only through its one-time activation link
    // (docs/ACCOUNT_ACTIVATION_FLOW.md). It may not be turned into an account
    // here, around that review.
    const { count: cases } = await admin
      .from("verification_cases")
      .select("id", { count: "exact", head: true })
      .eq("access_request_id", requestId);
    if ((cases ?? 0) > 0) {
      return { error: "This application goes through verification. Review it under Verification; the applicant creates the account from the approval email.", created: null };
    }
    fromRequest = { website: role === "company" ? req.website : null };
  }
  const tempPassword = temporaryPassword();

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: tempPassword,
    // Admin-vetted account: no confirmation email, the admin hands over the
    // temporary password out of band.
    email_confirm: true,
    // Authoritative forced-reset gate (§4.2). app_metadata is service-role
    // writable only, so the user cannot clear it to skip the reset.
    app_metadata: { must_change_password: true },
  });

  if (error || !data.user) {
    return {
      error: error?.message ?? "Could not create that account.",
      created: null,
    };
  }

  // Only creators get an inbound alias — companies never receive offer mail.
  const inboundAlias =
    role === "creator" ? generateInboundAlias(fullName) : null;

  const { error: profileError } = await admin.from("profiles").insert({
    id: data.user.id,
    full_name: fullName,
    role,
    region,
    subscription_plan: "Starter",
    inbound_alias: inboundAlias,
    primary_email: email,
    must_change_password: true,
    // Owner decision (2026-11-24): an account the admin creates here is active
    // at once. Verification details are collected from applicants on
    // /get-started → /apply, before approval, never after an admin creates
    // the account.
    account_status: "active",
    ...(fromRequest?.website ? { company_website: fromRequest.website } : {}),
  });

  if (profileError) {
    // Don't leave a half-created account that can log in but has no profile.
    await admin.auth.admin.deleteUser(data.user.id);
    return {
      error: `Account rolled back — profile could not be created: ${profileError.message}`,
      created: null,
    };
  }

  if (requestId) {
    // Compare-and-set on status so two admins cannot both approve one row.
    await admin
      .from("access_requests")
      .update({
        status: "approved",
        reviewed_by: reviewer.id,
        reviewed_at: new Date().toISOString(),
        created_profile_id: data.user.id,
      })
      .eq("id", requestId)
      .eq("status", "pending");
    revalidatePath("/admin/requests");
  }

  revalidatePath("/admin/users");
  return { error: null, created: { email, tempPassword } };
}

/**
 * Edit an existing account's plan, region or role, and/or renew its
 * subscription for a chosen duration.
 *
 * Reads the current row first so admin_actions gets an exact old -> new diff
 * and so a role change can tell whether it's actually moving into or out of
 * 'creator' -- inbound_alias generation depends on that, not just the new
 * value in isolation.
 *
 * Void return, same as the violation-queue actions below: this is a plain
 * <select> form with no free text, so there is nothing a user could submit
 * that the browser's own required/option constraints don't already rule out.
 */
export async function updateProfile(formData: FormData): Promise<void> {
  const admin = await requireRole("admin");

  const targetId = String(formData.get("profile_id") ?? "");
  // Own row never renders a Manage control, so reaching this is only possible
  // via a hand-crafted request -- silently refuse rather than let an admin
  // lock themselves out of their own account.
  if (!targetId || targetId === admin.id) return;

  const plan = String(formData.get("subscription_plan") ?? "") as SubscriptionPlan;
  const region = String(formData.get("region") ?? "") as Region;
  const role = String(formData.get("role") ?? "") as Role;
  if (!PLANS.includes(plan) || !REGIONS.includes(region) || !ROLES.includes(role)) {
    return;
  }

  // Duration is opt-in: "none" (the form's default) means don't touch
  // subscription_expires_at at all, so saving an unrelated region/role edit
  // can never accidentally renew someone's subscription as a side effect.
  const durationPreset = String(formData.get("duration_preset") ?? "none");
  let explicitDurationDays: number | null = null;
  if (durationPreset === "custom") {
    const customDays = Number(formData.get("custom_days"));
    if (Number.isFinite(customDays) && customDays > 0) {
      explicitDurationDays = Math.floor(customDays);
    }
  } else {
    const preset = Number(durationPreset);
    if (DURATION_PRESETS.includes(preset)) explicitDurationDays = preset;
  }

  const service = createAdminClient();

  const { data: current } = await service
    .from("profiles")
    .select("subscription_plan, subscription_expires_at, region, role, inbound_alias, full_name")
    .eq("id", targetId)
    .single();
  if (!current) return;

  const updates: Database["public"]["Tables"]["profiles"]["Update"] = {};
  const auditRows: {
    action: AdminActionType;
    old_value: string | null;
    new_value: string;
  }[] = [];

  const planChanged = current.subscription_plan !== plan;
  if (planChanged) {
    updates.subscription_plan = plan;
    auditRows.push({
      action: "plan_change",
      old_value: current.subscription_plan,
      new_value: plan,
    });
  }

  if (plan === "Starter") {
    // Starter never expires. Clearing this only matters when the plan is
    // actually changing away from a paid one -- an unrelated edit while
    // already on Starter has nothing to clear.
    if (planChanged) updates.subscription_expires_at = null;
  } else {
    // A duration applies whenever the admin explicitly picked one. Moving
    // INTO a paid plan with no duration chosen falls back to a 30-day grant
    // -- a paid plan can never end up with no expiry by accident -- but
    // leaving the plan unchanged with no duration chosen touches nothing.
    const durationDays = explicitDurationDays ?? (planChanged ? 30 : null);
    if (durationDays !== null) {
      const newExpiry = extendExpiry(current.subscription_expires_at, durationDays);
      updates.subscription_expires_at = newExpiry;
      auditRows.push({
        action: "renewal",
        old_value: current.subscription_expires_at,
        new_value: newExpiry,
      });
    }
  }

  if (current.region !== region) {
    updates.region = region;
    auditRows.push({
      action: "region_change",
      old_value: current.region,
      new_value: region,
    });
  }
  if (current.role !== role) {
    updates.role = role;
    auditRows.push({
      action: "role_change",
      old_value: current.role,
      new_value: role,
    });
    // Only creators get an inbound alias (§5.1). Moving into 'creator'
    // without one yet generates one; moving away leaves an existing alias in
    // place rather than deleting it -- nothing else depends on this deleting
    // cleanly, and a stale unused alias is harmless.
    if (role === "creator" && !current.inbound_alias) {
      updates.inbound_alias = generateInboundAlias(current.full_name);
    }
  }

  if (Object.keys(updates).length === 0) return;

  const { error } = await service
    .from("profiles")
    .update(updates)
    .eq("id", targetId);
  if (error) return;

  await service.from("admin_actions").insert(
    auditRows.map((row) => ({
      ...row,
      admin_id: admin.id,
      target_profile_id: targetId,
    })),
  );

  revalidatePath("/admin/users");
}

/**
 * Ban or unban an account directly from the Accounts page.
 *
 * Distinct from banProfile() in admin/violations/actions.ts, which applies
 * the automatic §6/§12 permanent ban tied to a logged violation and always
 * uses the same fixed reason. This is for admin discretion with no violation
 * on file -- a Discord report, a chargeback, a suspected fraud pattern -- so
 * the reason is admin-entered rather than fixed, and unlike that flow, it can
 * be reversed: an admin's own mistaken ban should not require a database
 * edit to undo.
 */
export async function setBan(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireRole("admin");

  const targetId = String(formData.get("profile_id") ?? "");
  const action = String(formData.get("action") ?? "");
  if (!targetId) return fail("ui.errors.invalid");
  if (targetId === admin.id) return fail("admin.users.errors.self");
  if (action !== "ban" && action !== "unban") return fail("ui.errors.invalid");

  const service = createAdminClient();

  if (action === "ban") {
    const reason = String(formData.get("reason") ?? "").trim();
    if (!reason) return fail("admin.users.errors.reason");

    const { data, error } = await service
      .from("profiles")
      .update({ banned_at: new Date().toISOString(), banned_reason: reason })
      .eq("id", targetId)
      .select("id");
    if (error) {
      log.error("admin.ban_failed", { profile_id: targetId, error });
      return fail("admin.users.errors.failed");
    }
    if (!data?.length) return fail("ui.errors.notFound");
    await setAuthBan(service, targetId, true);

    const { error: auditError } = await service.from("admin_actions").insert({
      admin_id: admin.id,
      target_profile_id: targetId,
      action: "ban",
      old_value: null,
      new_value: reason,
    });
    if (auditError) log.error("admin.audit_failed", { action: "ban", profile_id: targetId, error: auditError });
  } else {
    // A self-closed account stays closed: unbanning would clear banned_at on an
    // anonymised profile whose auth user is deliberately banned.
    const { data: current } = await service.from("profiles").select("banned_reason").eq("id", targetId).maybeSingle();
    if (current?.banned_reason === "account_closed") return fail("admin.users.errors.failed");
    const { data, error } = await service
      .from("profiles")
      .update({ banned_at: null, banned_reason: null })
      .eq("id", targetId)
      .select("id");
    if (error) {
      log.error("admin.unban_failed", { profile_id: targetId, error });
      return fail("admin.users.errors.failed");
    }
    if (!data?.length) return fail("ui.errors.notFound");
    await setAuthBan(service, targetId, false);

    const { error: auditError } = await service.from("admin_actions").insert({
      admin_id: admin.id,
      target_profile_id: targetId,
      action: "unban",
      old_value: null,
      new_value: null,
    });
    if (auditError) log.error("admin.audit_failed", { action: "unban", profile_id: targetId, error: auditError });
  }

  revalidatePath("/admin/users");
  return OK;
}

export type ResetPasswordState = {
  /** Dictionary key, shown translated by the client. */
  errorKey: string | null;
  /** Shown once. Never stored, never re-shown. */
  result: { email: string; tempPassword: string } | null;
};

/**
 * Admin: give another account a new temporary password. The person is forced
 * to choose their own at next sign-in (the same must_change_password gate as
 * a newly created account), and the old password stops working at once.
 */
export async function resetUserPassword(
  _prev: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const admin = await requireRole("admin");
  const targetId = String(formData.get("profile_id") ?? "");
  if (!UUID.test(targetId)) return { errorKey: "ui.errors.invalid", result: null };
  if (targetId === admin.id) return { errorKey: "adminAccounts.errors.self", result: null };

  const limit = await consumeRateLimit("admin_account_write", admin.id);
  if (!limit.allowed) return { errorKey: "adminAccounts.errors.rateLimited", result: null };

  const service = createAdminClient();
  const { data: target } = await service
    .from("profiles")
    .select("id, primary_email, banned_reason")
    .eq("id", targetId)
    .maybeSingle();
  if (!target) return { errorKey: "ui.errors.notFound", result: null };
  if (target.banned_reason === "account_closed") return { errorKey: "adminAccounts.errors.closed", result: null };

  const tempPassword = temporaryPassword();
  const { error } = await service.auth.admin.updateUserById(targetId, {
    password: tempPassword,
    app_metadata: { must_change_password: true },
  });
  if (error) {
    log.error("admin.password_reset_failed", { profile_id: targetId, error });
    return { errorKey: "adminAccounts.errors.failed", result: null };
  }
  const { error: profileError } = await service.from("profiles").update({ must_change_password: true }).eq("id", targetId);
  if (profileError) log.error("admin.password_reset_profile_failed", { profile_id: targetId, error: profileError });

  log.info("admin.password_reset", { admin_id: admin.id, profile_id: targetId });
  revalidatePath("/admin/users");
  return { errorKey: null, result: { email: target.primary_email, tempPassword } };
}

/**
 * Admin: delete another account. This is the same closure a person gets from
 * Settings (closeAccount): the profile is anonymised and the sign-in is
 * disabled, personal data, platform tokens and files are removed, and deal
 * rooms and messages stay under Privacy §9 so the other party's records are
 * not broken. It refuses an admin, an account with an agreed or disputed
 * deal, and an account that still holds wallet money.
 */
export async function deleteUserAccount(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireRole("admin");
  const targetId = String(formData.get("profile_id") ?? "");
  if (!UUID.test(targetId)) return fail("ui.errors.invalid");
  if (targetId === admin.id) return fail("adminAccounts.errors.self");

  const limit = await consumeRateLimit("admin_account_write", admin.id);
  if (!limit.allowed) return fail("adminAccounts.errors.rateLimited");

  const result = await closeAccount(targetId);
  if (!result.ok) return fail(result.errorKey);

  log.info("admin.account_deleted", { admin_id: admin.id, profile_id: targetId });
  revalidatePath("/admin/users");
  return OK;
}

/**
 * Admin: delete ONE of a creator's deals, for example a room the intake opened
 * for a newsletter, a service pitch or a sign-in mail before its filters caught
 * it. Admin only, re-checked here: creators never see this button.
 *
 * Refused for an in-app deal (a company account is the other party and its
 * records must not break) and for a deal that was agreed, paid or disputed.
 * Deleting a room also removes its messages and notifications (ON DELETE
 * CASCADE); the inbound_emails audit row stays, with its room link cleared.
 * The mail itself is in the creator's own inbox and is not touched.
 */
export async function deleteCreatorDeal(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireRole("admin");
  const creatorId = String(formData.get("profile_id") ?? "");
  const chatId = String(formData.get("chat_id") ?? "");
  if (!UUID.test(creatorId) || !UUID.test(chatId)) return fail("ui.errors.invalid");

  const limit = await consumeRateLimit("admin_account_write", admin.id);
  if (!limit.allowed) return fail("adminAccounts.errors.rateLimited");

  const service = createAdminClient();
  const { data: room } = await service
    .from("deal_chats")
    .select("id, creator_id, company_id, deal_status")
    .eq("id", chatId)
    .eq("creator_id", creatorId)
    .maybeSingle();
  if (!room) return fail("ui.errors.notFound");
  const refusal = adminDeleteRefusal(room);
  if (refusal) return fail(`adminAccounts.errors.${refusal}`);

  const { data: gone, error } = await service
    .from("deal_chats")
    .delete()
    .eq("id", chatId)
    .eq("creator_id", creatorId)
    .is("company_id", null)
    .select("id");
  if (error) {
    log.error("admin.deal_delete_failed", { chat_id: chatId, error });
    return fail("adminAccounts.errors.failed");
  }
  if (!gone?.length) return fail("ui.errors.notFound");

  log.info("admin.creator_deal_deleted", { admin_id: admin.id, profile_id: creatorId, chat_id: chatId });
  revalidatePath(`/admin/users/${creatorId}/deals`);
  return OK;
}
