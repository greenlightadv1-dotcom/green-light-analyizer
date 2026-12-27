import type { Metadata } from "next";
import { AdminWalletView, type AdminWalletData } from "@/components/wallet/AdminWalletView";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { DealLedger } from "@/components/wallet/DealLedger";
import { listDealLedger } from "@/lib/collab/queries";
import { WALLET_PAUSED } from "@/lib/wallet/money";

export const metadata: Metadata = { title: "Wallets" };

export default async function AdminWalletPage() {
  const profile = await requireRole("admin");
  // While Green Light holds no deal money, admins work from the deal ledger:
  // each deal's platform fee is set and marked paid on its collaboration page.
  if (WALLET_PAUSED) return <DealLedger items={await listDealLedger(profile.id)} />;
  const db = createAdminClient();

  const [wallets, pending, companies, fees] = await Promise.all([
    db.from("wallets").select("profile_id, available_cents, held_cents"),
    db.from("withdrawal_requests").select("id, creator_id, amount_cents, method, details, created_at").eq("status", "pending").order("created_at"),
    db.from("profiles").select("id, full_name").eq("role", "company").order("full_name"),
    db.from("wallet_entries").select("available_delta").is("profile_id", null),
  ]);

  // A database without 0050 answers these reads with an error: say so plainly.
  if (wallets.error || pending.error) {
    const data: AdminWalletData = { ready: false, companies: [], pending: [], platformEarnedCents: 0 };
    return <AdminWalletView data={data} />;
  }

  const balance = new Map((wallets.data ?? []).map((w) => [w.profile_id, w]));
  const creatorIds = (pending.data ?? []).map((w) => w.creator_id);
  const names = new Map<string, string>();
  if (creatorIds.length) {
    const { data } = await db.from("profiles").select("id, full_name").in("id", creatorIds);
    for (const p of data ?? []) names.set(p.id, p.full_name);
  }

  const data: AdminWalletData = {
    ready: true,
    companies: (companies.data ?? []).map((c) => ({
      id: c.id,
      name: c.full_name,
      availableCents: balance.get(c.id)?.available_cents ?? 0,
      heldCents: balance.get(c.id)?.held_cents ?? 0,
    })),
    pending: (pending.data ?? []).map((w) => ({
      id: w.id,
      creatorName: names.get(w.creator_id) ?? "—",
      amountCents: w.amount_cents,
      method: w.method,
      details: w.details,
      createdAt: w.created_at,
    })),
    platformEarnedCents: (fees.data ?? []).reduce((sum, r) => sum + r.available_delta, 0),
  };
  return <AdminWalletView data={data} />;
}
