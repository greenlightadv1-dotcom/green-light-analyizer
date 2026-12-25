import type { Metadata } from "next";
import { MoneyFlowView } from "@/components/money/MoneyFlowView";

export const metadata: Metadata = {
  title: "Where your money is",
  description:
    "How a deal paid through Green Light moves: who holds the money, when it moves, and the fees Green Light keeps.",
};

/**
 * Public, like /terms: a creator or a company should be able to see how the
 * money moves before they apply, and the landing FAQ links here (session.ts
 * lists it as a public path). It explains clause 6 of the Terms in plain
 * words and adds nothing to it: the fees come from lib/plans and
 * lib/wallet/money, the same values the Terms and the wallet use.
 */
export default function HowMoneyWorksPage() {
  return <MoneyFlowView />;
}
