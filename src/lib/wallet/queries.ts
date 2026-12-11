import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/types/database";

export type Wallet = Database["public"]["Tables"]["wallets"]["Row"];
export type DealEscrow = Database["public"]["Tables"]["deal_escrows"]["Row"];
export type WalletEntry = Database["public"]["Tables"]["wallet_entries"]["Row"];
export type WithdrawalRequest = Database["public"]["Tables"]["withdrawal_requests"]["Row"];

/**
 * Reads use the caller's own client: RLS (0050) returns only their own wallet,
 * ledger and withdrawals, and escrows they are a party to. A database without
 * 0050 answers with an error, which reads as "no wallet yet" rather than a 500.
 */

export async function getWallet(profileId: string): Promise<Wallet | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("wallets").select("*").eq("profile_id", profileId).maybeSingle();
  return data ?? null;
}

export async function listWalletEntries(profileId: string, limit = 30): Promise<WalletEntry[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("wallet_entries")
    .select("*")
    .eq("profile_id", profileId)
    .order("id", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function listMyWithdrawals(creatorId: string, limit = 10): Promise<WithdrawalRequest[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("withdrawal_requests")
    .select("*")
    .eq("creator_id", creatorId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** The live (held) escrow of a deal, or the most recent resolved one. */
export async function getEscrowForDeal(chatId: string): Promise<DealEscrow | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("deal_escrows")
    .select("*")
    .eq("deal_chat_id", chatId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}
