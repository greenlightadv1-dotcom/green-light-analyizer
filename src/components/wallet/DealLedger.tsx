"use client";

import Link from "next/link";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { paymentStage } from "@/lib/collab/payments";
import { dealPayments, dollarsToCents, formatCents } from "@/lib/wallet/money";
import type { Collaboration, DeliverableStatus } from "@/lib/types/database";

export type LedgerItem = {
  collaboration: Collaboration;
  deliverables: { status: DeliverableStatus }[];
  briefTitle: string;
  counterpart: string;
};

const TONE: Record<string, string> = {
  fee_due: "text-warning",
  payment_due: "text-warning",
  awaiting_receipt: "text-info",
  disputed: "text-danger",
  publish: "text-success",
  done: "text-success",
  cancelled: "text-fg-muted",
  working: "text-fg",
};

/**
 * The wallet while Green Light holds no deal money (WALLET_PAUSED): a record
 * of where each agreed deal's money goes, so both sides can follow it. Per
 * deal: its value, the platform fee paid to Green Light, what the company
 * pays the creator directly, and the stage of the money steps (0062). No
 * balance, no top-up and no withdrawal.
 */
export function DealLedger({ items, basePath = "" }: { items: LedgerItem[]; basePath?: string }) {
  const { t, locale } = useTranslation();
  const fmt = (v: number) => formatCents(v, locale === "ar" ? "ar-EG" : "en-US");
  return (
    <>
      <SectionHeader title={t("dealPay.ledger.title")} description={t("dealPay.ledger.lead")} />
      <GlassPanel className="overflow-hidden">
        {items.length === 0 ? (
          <p className="px-5 py-8 text-sm text-fg-muted">{t("dealPay.ledger.empty")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map(({ collaboration: c, deliverables, briefTitle, counterpart }) => {
              const cents = dollarsToCents(c.agreed_amount_usd) ?? 0;
              const money = dealPayments(cents, c.fee_company_bps, c.fee_creator_bps);
              const stage = paymentStage(c, deliverables);
              return (
                <li key={c.id} className="grid gap-2 px-5 py-4 text-sm sm:grid-cols-[1.6fr_repeat(3,1fr)_1.3fr] sm:items-center">
                  <div className="min-w-0">
                    <p dir="auto" className="truncate font-medium text-fg">{briefTitle || t("dealPay.ledger.deal")}</p>
                    <p dir="auto" className="truncate text-xs text-fg-muted">{counterpart}</p>
                  </div>
                  <Cell label={t("dealPay.ledger.value")} value={fmt(money.amountCents)} />
                  <Cell label={t("dealPay.ledger.fee")} value={fmt(money.platformFeeCents)} />
                  <Cell label={t("dealPay.ledger.transfer")} value={fmt(money.creatorTransferCents)} />
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className={`text-xs font-medium ${TONE[stage] ?? "text-fg"}`}>{t(`dealPay.ledger.stage.${stage}`)}</span>
                    <Link href={`${basePath}/collaborations/${c.id}`} className="text-xs font-semibold text-accent underline-offset-4 hover:underline">
                      {t("dealPay.ledger.open")}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </GlassPanel>
      <p className="mt-4 text-xs leading-relaxed text-fg-muted">
        <Link href="/how-money-works" className="font-semibold text-accent underline-offset-4 hover:underline">{t("wallet.soon.more")}</Link>
      </p>
    </>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-fg-muted sm:hidden">{label}</p>
      <p className="tabular-nums text-fg" dir="ltr">{value}</p>
    </div>
  );
}
