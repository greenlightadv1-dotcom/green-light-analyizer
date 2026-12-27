"use server";

import { revalidatePath } from "next/cache";
import { log } from "@/lib/log";
import { requireProfile } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushDealStatus } from "@/lib/push/notify";
import { OK, fail, type ActionResult } from "@/lib/ui/action-result";
import {
  COMPANY_FEE_BPS, CREATOR_FEE_BPS, WALLET_PAUSED, WITHDRAWAL_METHODS, parseAmountToCents, walletErrorKey,
  type WithdrawalMethod,
} from "@/lib/wallet/money";

/**
 * Every money move goes through a SECURITY DEFINER function in the database
 * (migration 0050) that locks the rows, checks who may do it and appends to
 * the ledger. These actions only identify the caller from the session (never
 * from the form), validate what a person typed, rate-limit, and translate the
 * database's refusal into a dictionary key. The browser role has no grant to
 * call those functions or to write the tables, so nothing here can be skipped
 * by calling PostgREST directly.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function revalidateDeal(chatId: string) {
  revalidatePath(`/inbox/${chatId}`);
  revalidatePath("/inbox");
  revalidatePath("/wallet");
}

/** Company: put an agreed deal's amount into escrow. */
export async function fundDeal(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireProfile();
  if (profile.role !== "company") return fail("wallet.errors.not_allowed");
  // Paused (lib/wallet/money.ts): Green Light does not hold deal money.
  if (WALLET_PAUSED) return fail("wallet.errors.paused");
  const chatId = String(fd.get("chat_id") ?? "");
  const cents = parseAmountToCents(String(fd.get("amount") ?? ""));
  if (!UUID.test(chatId)) return fail("ui.errors.invalid");
  if (cents === null) return fail("wallet.errors.bad_amount");

  const limit = await consumeRateLimit("wallet_write", profile.id);
  if (!limit.allowed) return fail("wallet.errors.rateLimited");

  const { error } = await createAdminClient().rpc("wallet_fund_deal", {
    p_chat: chatId, p_company: profile.id, p_amount: cents,
    p_company_bps: COMPANY_FEE_BPS, p_creator_bps: CREATOR_FEE_BPS,
  });
  if (error) {
    log.warn("wallet.fund_refused", { chat_id: chatId, error });
    return fail(walletErrorKey(error.message));
  }
  revalidateDeal(chatId);
  return OK;
}

/** Creator: confirm the work has started. After this the company cannot cancel on its own. */
export async function startWork(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireProfile();
  if (profile.role !== "creator") return fail("wallet.errors.not_allowed");
  const chatId = String(fd.get("chat_id") ?? "");
  if (!UUID.test(chatId)) return fail("ui.errors.invalid");
  const limit = await consumeRateLimit("wallet_write", profile.id);
  if (!limit.allowed) return fail("wallet.errors.rateLimited");

  const { error } = await createAdminClient().rpc("wallet_start_work", { p_chat: chatId, p_creator: profile.id });
  if (error) {
    log.warn("wallet.start_refused", { chat_id: chatId, error });
    return fail(walletErrorKey(error.message));
  }
  revalidateDeal(chatId);
  return OK;
}

/** Company (or an admin settling a dispute): the ad was delivered, pay the creator. */
export async function releaseDeal(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireProfile();
  if (profile.role !== "company" && profile.role !== "admin") return fail("wallet.errors.not_allowed");
  const chatId = String(fd.get("chat_id") ?? "");
  if (!UUID.test(chatId)) return fail("ui.errors.invalid");
  const limit = await consumeRateLimit("wallet_write", profile.id);
  if (!limit.allowed) return fail("wallet.errors.rateLimited");

  const admin = createAdminClient();
  const { error } = await admin.rpc("wallet_release_deal", { p_chat: chatId, p_actor: profile.id });
  if (error) {
    log.warn("wallet.release_refused", { chat_id: chatId, error });
    return fail(walletErrorKey(error.message));
  }
  // Tell the other side(s); the status is now `paid`.
  const { data: chat } = await admin.from("deal_chats").select("creator_id, company_id").eq("id", chatId).maybeSingle();
  for (const id of [chat?.creator_id, chat?.company_id]) if (id && id !== profile.id) pushDealStatus(id, chatId, "paid");
  revalidateDeal(chatId);
  return OK;
}

/**
 * Cancel the escrow. Before work started a company's cancel returns the money
 * at once; after, it opens a dispute and the money stays held for an admin.
 * The creator and an admin can always cancel.
 */
export async function cancelEscrow(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireProfile();
  const chatId = String(fd.get("chat_id") ?? "");
  if (!UUID.test(chatId)) return fail("ui.errors.invalid");
  const limit = await consumeRateLimit("wallet_write", profile.id);
  if (!limit.allowed) return fail("wallet.errors.rateLimited");

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("wallet_refund_deal", { p_chat: chatId, p_actor: profile.id });
  if (error) {
    log.warn("wallet.refund_refused", { chat_id: chatId, error });
    return fail(walletErrorKey(error.message));
  }
  const { data: chat } = await admin.from("deal_chats").select("creator_id, company_id").eq("id", chatId).maybeSingle();
  for (const id of [chat?.creator_id, chat?.company_id]) {
    if (id && id !== profile.id) pushDealStatus(id, chatId, data === "disputed" ? "disputed" : "negotiating");
  }
  revalidateDeal(chatId);
  return OK;
}

/** Creator: ask to withdraw. An admin pays it out by hand and marks it. */
export async function requestWithdrawal(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireProfile();
  if (profile.role !== "creator") return fail("wallet.errors.not_allowed");
  // Paused (lib/wallet/money.ts): no payout details are taken while it is.
  if (WALLET_PAUSED) return fail("wallet.errors.paused");
  const cents = parseAmountToCents(String(fd.get("amount") ?? ""));
  const method = String(fd.get("method") ?? "") as WithdrawalMethod;
  const details = String(fd.get("details") ?? "").trim();
  if (cents === null) return fail("wallet.errors.bad_amount");
  if (!WITHDRAWAL_METHODS.includes(method)) return fail("wallet.errors.bad_method");
  if (details.length < 3 || details.length > 200) return fail("wallet.errors.bad_details");

  const limit = await consumeRateLimit("wallet_write", profile.id);
  if (!limit.allowed) return fail("wallet.errors.rateLimited");

  const { error } = await createAdminClient().rpc("wallet_request_withdrawal", {
    p_creator: profile.id, p_amount: cents, p_method: method, p_details: details,
  });
  if (error) {
    log.warn("wallet.withdrawal_refused", { error });
    return fail(walletErrorKey(error.message));
  }
  revalidatePath("/wallet");
  revalidatePath("/admin/wallet");
  return OK;
}
