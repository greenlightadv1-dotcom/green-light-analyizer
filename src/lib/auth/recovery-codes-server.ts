import "server-only";

import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateRecoveryCodes, hashRecoveryCode, normalizeRecoveryCode } from "./recovery-codes";

/**
 * Two-factor recovery codes, the server half (rules in recovery-codes.ts).
 * Table 0054 mfa_recovery_codes is service-role only. If the table is not
 * there yet (migration not applied), every call answers "unavailable" and
 * two-factor works as before, without codes.
 */

function key(): string | null {
  return process.env.SUPABASE_SERVICE_ROLE_KEY ?? null;
}

/** Replaces the account's codes with ten new ones; returns them once, or null. */
export async function replaceRecoveryCodes(userId: string): Promise<string[] | null> {
  const k = key();
  if (!k) return null;
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return null;
  }
  const { error: clearError } = await admin.from("mfa_recovery_codes").delete().eq("profile_id", userId);
  if (clearError) {
    log.warn("mfa.recovery_codes_unavailable", { error: clearError });
    return null;
  }
  const codes = generateRecoveryCodes();
  const rows = codes.map((c) => ({ profile_id: userId, code_hash: hashRecoveryCode(normalizeRecoveryCode(c)!, userId, k) }));
  const { error } = await admin.from("mfa_recovery_codes").insert(rows);
  if (error) {
    log.error("mfa.recovery_codes_insert_failed", { error });
    return null;
  }
  return codes;
}

/** Removes every code of the account (two-factor turned off). */
export async function clearRecoveryCodes(userId: string): Promise<void> {
  const { error } = await createAdminClient().from("mfa_recovery_codes").delete().eq("profile_id", userId);
  if (error) log.warn("mfa.recovery_codes_clear_failed", { error });
}

/** How many unused codes the account still has, or null if unknown. */
export async function remainingRecoveryCodes(userId: string): Promise<number | null> {
  try {
    const { count, error } = await createAdminClient()
      .from("mfa_recovery_codes")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", userId)
      .is("used_at", null);
    return error ? null : (count ?? 0);
  } catch {
    return null;
  }
}

export type RecoveryUse = { ok: true; id: number } | { ok: false; reason: "wrong" | "unavailable" };

/**
 * Spends one code: marks it used in the same statement that checks it is
 * still unused, so a code works exactly once even if sent twice at once.
 */
export async function spendRecoveryCode(userId: string, typed: unknown): Promise<RecoveryUse> {
  const k = key();
  if (!k) return { ok: false, reason: "unavailable" };
  const normalized = normalizeRecoveryCode(typed);
  if (!normalized) return { ok: false, reason: "wrong" };
  const { data, error } = await createAdminClient()
    .from("mfa_recovery_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("profile_id", userId)
    .eq("code_hash", hashRecoveryCode(normalized, userId, k))
    .is("used_at", null)
    .select("id");
  if (error) {
    log.warn("mfa.recovery_code_check_failed", { error });
    return { ok: false, reason: "unavailable" };
  }
  return data && data.length === 1 ? { ok: true, id: data[0].id } : { ok: false, reason: "wrong" };
}

/** Puts a spent code back when the step after it failed. */
export async function unspendRecoveryCode(id: number): Promise<void> {
  await createAdminClient().from("mfa_recovery_codes").update({ used_at: null }).eq("id", id);
}

/**
 * Removes every authenticator factor of the account with the service role,
 * so the proxy stops asking for a 6-digit code. Returns false on any failure.
 */
export async function removeAllAuthenticators(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  if (error) {
    log.error("mfa.admin_list_failed", { error });
    return false;
  }
  for (const f of data?.factors ?? []) {
    if (f.factor_type !== "totp") continue;
    const { error: delError } = await admin.auth.admin.mfa.deleteFactor({ userId, id: f.id });
    if (delError) {
      log.error("mfa.admin_delete_failed", { error: delError });
      return false;
    }
  }
  return true;
}
