"use server";

import { revalidatePath } from "next/cache";
import { log } from "@/lib/log";
import { requireRole } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { OK, fail, type ActionResult } from "@/lib/ui/action-result";
import { WALLET_PAUSED, parseAmountToCents, walletErrorKey } from "@/lib/wallet/money";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Admin: record a company's top-up after the money has actually arrived. */
export async function creditCompany(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await requireRole("admin");
  // Paused (lib/wallet/money.ts): Green Light takes no company money in.
  if (WALLET_PAUSED) return fail("wallet.errors.paused");
  const companyId = String(fd.get("company_id") ?? "");
  const cents = parseAmountToCents(String(fd.get("amount") ?? ""));
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  if (!UUID.test(companyId)) return fail("ui.errors.invalid");
  if (cents === null) return fail("wallet.errors.bad_amount");
  if (note.length < 3) return fail("wallet.errors.bad_details");

  const limit = await consumeRateLimit("wallet_write", admin.id);
  if (!limit.allowed) return fail("wallet.errors.rateLimited");

  const { error } = await createAdminClient().rpc("wallet_admin_credit", {
    p_admin: admin.id, p_company: companyId, p_amount: cents, p_note: note,
  });
  if (error) {
    log.warn("wallet.credit_refused", { error });
    return fail(walletErrorKey(error.message));
  }
  revalidatePath("/admin/wallet");
  return OK;
}

/** Admin: mark a withdrawal paid (money sent by hand) or rejected (returned to the creator). */
export async function resolveWithdrawal(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await requireRole("admin");
  const id = String(fd.get("withdrawal_id") ?? "");
  const outcome = String(fd.get("outcome") ?? "");
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  if (!UUID.test(id)) return fail("ui.errors.invalid");
  if (outcome !== "paid" && outcome !== "rejected") return fail("ui.errors.invalid");

  const limit = await consumeRateLimit("wallet_write", admin.id);
  if (!limit.allowed) return fail("wallet.errors.rateLimited");

  const { error } = await createAdminClient().rpc("wallet_resolve_withdrawal", {
    p_admin: admin.id, p_id: id, p_outcome: outcome, p_note: note,
  });
  if (error) {
    log.warn("wallet.resolve_refused", { error });
    return fail(walletErrorKey(error.message));
  }
  revalidatePath("/admin/wallet");
  return OK;
}
