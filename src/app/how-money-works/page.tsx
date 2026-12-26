import type { Metadata } from "next";
import { MoneyFlowView } from "@/components/money/MoneyFlowView";

export const metadata: Metadata = {
  title: "Where your money is",
  description:
    "How a deal agreed on Green Light is paid: the company pays the creator directly, and Green Light bills only its own fees.",
};

/**
 * Public, like /terms: a creator or a company should be able to see how the
 * money moves before they apply, and the landing FAQ links here (session.ts
 * lists it as a public path). Since 2026-12-26 the wallet is paused
 * (lib/wallet/money.ts), so it explains the direct payment; the fees come
 * from lib/plans and lib/wallet/money, the same values the Terms use.
 */
export default function HowMoneyWorksPage() {
  return <MoneyFlowView />;
}
