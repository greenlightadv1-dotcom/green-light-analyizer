import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WalletView } from "@/components/wallet/WalletView";
import { requireProfile } from "@/lib/auth";
import { DealLedger } from "@/components/wallet/DealLedger";
import { listDealLedger } from "@/lib/collab/queries";
import { WALLET_PAUSED } from "@/lib/wallet/money";
import { getWallet, listMyWithdrawals, listWalletEntries } from "@/lib/wallet/queries";

export const metadata: Metadata = { title: "Wallet" };

export default async function WalletPage() {
  const profile = await requireProfile();
  // Admins hold no wallet; their view is /admin/wallet.
  if (profile.role === "admin") redirect("/admin/wallet");
  const role = profile.role === "company" ? "company" : "creator";

  // While Green Light holds no deal money, the wallet is the deal ledger:
  // where each agreed deal's money goes, step by step (0062).
  if (WALLET_PAUSED) return <DealLedger items={await listDealLedger(profile.id)} />;

  const [wallet, entries, withdrawals] = await Promise.all([
    getWallet(profile.id),
    listWalletEntries(profile.id),
    role === "creator" ? listMyWithdrawals(profile.id) : Promise.resolve([]),
  ]);

  return (
    <WalletView
      role={role}
      availableCents={wallet?.available_cents ?? 0}
      heldCents={wallet?.held_cents ?? 0}
      entries={entries}
      withdrawals={withdrawals}
    />
  );
}
