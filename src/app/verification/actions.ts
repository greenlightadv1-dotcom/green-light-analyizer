"use server";

import { revalidatePath } from "next/cache";
import { requireAnyStatusProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/rate-limit";
import { log } from "@/lib/log";
import { EDITABLE, formDetails, kindsForRole, mergeDetails, parseDetails, verificationErrorKey } from "@/lib/verification/rules";
import { OK, fail, type ActionResult } from "@/lib/ui/action-result";
import { sendSystemNotification } from "@/lib/resend";
import { siteUrl } from "@/lib/constants/site";
import { CODE_TTL_MINUTES, MAX_CODE_ATTEMPTS, RESEND_COOLDOWN_SECONDS, codeEmail, codesMatch, generateCode, hashCode, normalizeCode } from "@/lib/verification/email-code";
import { prepareIdNumber, writeMatchKeys } from "@/lib/verification/match-keys-server";
import type { VerificationKind } from "@/lib/types/database";
import { platformProof } from "@/lib/verification/platform-proof";

/**
 * The applicant's side of verification (0032). Every statement is scoped to
 * the session's own profile id; the case id from the form only selects among
 * the caller's own cases. Transitions go through verification_transition(),
 * which re-checks ownership and state in the database.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function startVerification(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireAnyStatusProfile();
  const kind = String(fd.get("kind") ?? "") as VerificationKind;
  if (!kindsForRole(profile.role).includes(kind)) return fail("verification.errors.not_allowed");
  if (!(await consumeRateLimit("verification_write", profile.id)).allowed) return fail("verification.errors.rate_limited");
  const admin = createAdminClient();
  const { data: mine } = await admin.from("verification_cases").select("id, kind, status").eq("profile_id", profile.id);
  if ((mine ?? []).some((c) => c.kind === kind && c.status !== "rejected")) return OK;
  if (profile.account_status === "rejected") {
    // Reapplication after a rejection (0040): a new case, and the account goes
    // back to pending_verification. It becomes active again only when a
    // reviewer approves the new case; nothing here reactivates it.
    const { error } = await admin.rpc("verification_reapply", { p_profile: profile.id, p_kind: kind });
    if (error) {
      const key = verificationErrorKey(error.message);
      if (key === "ui.errors.generic") log.error("verification.reapply_failed", { error });
      return fail(key);
    }
    revalidatePath("/verification");
    return OK;
  }
  const { data, error } = await admin.from("verification_cases").insert({ profile_id: profile.id, kind }).select("id").single();
  if (error || !data) {
    log.error("verification.start_failed", { error });
    return fail("ui.errors.generic");
  }
  await admin.from("verification_events").insert({ case_id: data.id, actor_id: profile.id, event: "created" });
  revalidatePath("/verification");
  return OK;
}

export async function saveVerificationDetails(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireAnyStatusProfile();
  const caseId = String(fd.get("case_id") ?? "");
  if (!UUID.test(caseId)) return fail("ui.errors.invalid");
  if (!(await consumeRateLimit("verification_write", profile.id)).allowed) return fail("verification.errors.rate_limited");
  const admin = createAdminClient();
  const { data: row } = await admin.from("verification_cases").select("id, kind, status, details").eq("id", caseId).eq("profile_id", profile.id).maybeSingle();
  if (!row) return fail("verification.errors.not_found");
  if (!EDITABLE.includes(row.status)) return fail("verification.errors.invalid_state");
  // The ID number is fingerprinted and masked here; its plaintext is never stored (0041).
  const prepared = prepareIdNumber(row.kind, formDetails(fd.entries()));
  if (!prepared.ok) return fail(`verification.fieldErrors.${prepared.field}`);
  const parsed = mergeDetails(row.kind, row.details ?? {}, prepared.raw);
  if (!parsed.ok) return fail(`verification.fieldErrors.${parsed.field}`);
  const { error } = await admin
    .from("verification_cases")
    .update({ details: parsed.value, updated_at: new Date().toISOString() })
    .eq("id", caseId)
    .eq("profile_id", profile.id)
    .in("status", EDITABLE);
  if (error) {
    log.error("verification.save_failed", { error });
    return fail("ui.errors.generic");
  }
  await writeMatchKeys(caseId, row.kind, parsed.value, prepared.idFingerprint);
  revalidatePath("/verification");
  return OK;
}

/** Submit for review: validates every required field, then the database checks documents and state. */
export async function submitVerification(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireAnyStatusProfile();
  const caseId = String(fd.get("case_id") ?? "");
  if (!UUID.test(caseId)) return fail("ui.errors.invalid");
  if (fd.get("consent") !== "on") return fail("verification.errors.consent");
  if (!(await consumeRateLimit("verification_write", profile.id)).allowed) return fail("verification.errors.rate_limited");
  const admin = createAdminClient();
  const { data: row } = await admin.from("verification_cases").select("id, kind, details").eq("id", caseId).eq("profile_id", profile.id).maybeSingle();
  if (!row) return fail("verification.errors.not_found");
  const parsed = parseDetails(row.kind, row.details ?? {}, { requireAll: true });
  if (!parsed.ok) return fail(`verification.fieldErrors.${parsed.field}`);
  // A creator still applying proves one platform account is theirs (2026-12-13),
  // whenever this deployment offers a working connection.
  if (row.kind === "creator_kyc" && profile.account_status !== "active") {
    const proof = await platformProof(profile.id);
    if (proof.options.length && !proof.connected) return fail("authFlow.connect.required");
  }
  await writeMatchKeys(caseId, row.kind, parsed.value);
  const { error } = await admin.rpc("verification_transition", { p_actor: profile.id, p_case: caseId, p_action: "submit" });
  if (error) {
    const key = verificationErrorKey(error.message);
    if (key === "ui.errors.generic") log.error("verification.submit_failed", { error });
    return fail(key);
  }
  revalidatePath("/verification");
  revalidatePath("/admin/verification");
  return OK;
}

/** The HMAC key for code hashes; never leaves the server. */
function codeKey(): string | null {
  return process.env.SUPABASE_SERVICE_ROLE_KEY ?? null;
}

/**
 * 0049: email the applicant a 6-digit code to prove they control the address
 * on the account. The address is always the profile's own primary_email, never
 * a form value, so the code cannot be aimed at a third party.
 */
export async function sendEmailCode(): Promise<ActionResult> {
  const profile = await requireAnyStatusProfile();
  if (profile.email_verified_at) return OK;
  if (!(await consumeRateLimit("email_code_send", profile.id)).allowed) return fail("verification.errors.rate_limited");
  const key = codeKey();
  if (!key) return fail("ui.errors.generic");
  const admin = createAdminClient();
  const { data: prior } = await admin.from("email_verification_codes").select("sent_at").eq("profile_id", profile.id).maybeSingle();
  if (prior && Date.now() - new Date(prior.sent_at).getTime() < RESEND_COOLDOWN_SECONDS * 1000) return fail("verification.errors.rate_limited");
  const code = generateCode();
  const { error } = await admin.from("email_verification_codes").upsert(
    {
      profile_id: profile.id,
      email: profile.primary_email,
      code_hash: hashCode(code, profile.id, profile.primary_email, key),
      expires_at: new Date(Date.now() + CODE_TTL_MINUTES * 60_000).toISOString(),
      attempts: 0,
      sent_at: new Date().toISOString(),
    },
    { onConflict: "profile_id" },
  );
  if (error) {
    log.error("email_code.store_failed", { error });
    return fail("ui.errors.generic");
  }
  const mail = codeEmail(code);
  const sent = await sendSystemNotification({ to: profile.primary_email, ...mail, ctaUrl: `${siteUrl().replace(/\/+$/, "")}/verification` });
  if (!sent.ok) {
    log.error("email_code.send_failed", { reason: sent.error });
    return fail("ui.errors.generic");
  }
  revalidatePath("/verification");
  return OK;
}

/** 0049: check the code; on a match, set profiles.email_verified_at. */
export async function confirmEmailCode(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireAnyStatusProfile();
  if (profile.email_verified_at) return OK;
  if (!(await consumeRateLimit("email_code_check", profile.id)).allowed) return fail("verification.errors.rate_limited");
  const code = normalizeCode(String(fd.get("code") ?? ""));
  if (!code) return fail("verification.emailCode.invalid");
  const key = codeKey();
  if (!key) return fail("ui.errors.generic");
  const admin = createAdminClient();
  const { data: row } = await admin.from("email_verification_codes").select("*").eq("profile_id", profile.id).maybeSingle();
  if (!row || row.email.toLowerCase() !== profile.primary_email.toLowerCase()) return fail("verification.emailCode.none");
  if (new Date(row.expires_at).getTime() < Date.now()) return fail("verification.emailCode.expired");
  if (row.attempts >= MAX_CODE_ATTEMPTS) return fail("verification.emailCode.tooMany");
  // Count the attempt before comparing, so a crash cannot grant a free guess.
  await admin.from("email_verification_codes").update({ attempts: row.attempts + 1 }).eq("profile_id", profile.id);
  if (!codesMatch(row.code_hash, hashCode(code, profile.id, profile.primary_email, key))) return fail("verification.emailCode.invalid");
  const { error } = await admin.from("profiles").update({ email_verified_at: new Date().toISOString() }).eq("id", profile.id);
  if (error) {
    log.error("email_code.confirm_failed", { error });
    return fail("ui.errors.generic");
  }
  await admin.from("email_verification_codes").delete().eq("profile_id", profile.id);
  revalidatePath("/verification");
  revalidatePath("/admin/verification");
  return OK;
}
