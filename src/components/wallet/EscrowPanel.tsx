"use client";

import Link from "next/link";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { cancelEscrow, fundDeal, releaseDeal, startWork } from "@/app/(app)/wallet/actions";
import { WALLET_PAUSED, formatCents, splitDeal, escrowStage } from "@/lib/wallet/money";
import { BTN_DANGER, BTN_PRIMARY, FIELD } from "./classes";

type Escrow = {
  status: "held" | "released" | "refunded";
  amount_cents: number;
  company_fee_cents: number;
  creator_fee_cents: number;
  work_started_at: string | null;
} | null;

/**
 * Payment protection for an in-app deal. Shows where the money is and only the
 * buttons the viewer may press; every press is re-checked in the database
 * (migration 0050), so hiding a button here is a courtesy, not the guard.
 */
export function EscrowPanel({
  chatId, role, dealStatus, escrow, availableCents, suggestedAmount,
}: {
  chatId: string;
  role: "creator" | "company" | "admin";
  dealStatus: string | null;
  escrow: Escrow;
  /** The company's own spendable balance (null for the other roles). */
  availableCents: number | null;
  suggestedAmount: number | null;
}) {
  const { t } = useTranslation();
  const stage = escrowStage(escrow);
  const e = "wallet.escrow.";

  const body = (() => {
    if (stage === "released" && escrow) {
      return <p className="text-sm text-fg-muted">{t(`${e}released`, { net: formatCents(escrow.amount_cents - escrow.creator_fee_cents) })}</p>;
    }
    if (stage === "refunded") return <p className="text-sm text-fg-muted">{t(`${e}refunded`)}</p>;

    if (stage === "none") {
      // Paused (lib/wallet/money.ts): the company pays the creator directly.
      if (WALLET_PAUSED) {
        const key = role === "company" ? "directCompany" : role === "creator" ? "directCreator" : "directOther";
        return <p className="text-sm text-fg-muted">{t(`${e}${key}`)}</p>;
      }
      if (role !== "company") {
        return <p className="text-sm text-fg-muted">{role === "creator" ? t(`${e}creatorWaiting`) : t(`${e}notAgreed`)}</p>;
      }
      if (dealStatus !== "agreed") return <p className="text-sm text-fg-muted">{t(`${e}notAgreed`)}</p>;
      return <FundForm chatId={chatId} availableCents={availableCents ?? 0} suggestedAmount={suggestedAmount} />;
    }

    if (!escrow) return null;
    const total = formatCents(escrow.amount_cents + escrow.company_fee_cents);
    return (
      <div className="space-y-3">
        <p className="text-sm text-fg-muted">
          {role === "creator"
            ? t(`${e}creatorHeld`, { amount: formatCents(escrow.amount_cents), net: formatCents(escrow.amount_cents - escrow.creator_fee_cents), fee: formatCents(escrow.creator_fee_cents) })
            : t(`${e}companyHeld`, { total })}
        </p>
        {stage === "working" ? <p className="text-sm font-medium text-accent">{t(`${e}working`)}</p> : null}
        {role === "admin" && dealStatus === "disputed" ? <p className="text-sm text-warning">{t(`${e}disputedAdmin`)}</p> : null}

        <div className="flex flex-wrap gap-2">
          {role === "creator" && stage === "funded" ? (
            <ConfirmActionForm
              action={startWork} hidden={{ chat_id: chatId }}
              trigger={{ labelKey: `${e}startButton` }} triggerClassName={BTN_PRIMARY}
              titleKey={`${e}startConfirmTitle`} bodyKey={`${e}startConfirmBody`}
              confirmKey={`${e}startConfirmButton`} successKey={`${e}startDone`}
            />
          ) : null}
          {(role === "company" || role === "admin") && stage === "working" ? (
            <ConfirmActionForm
              action={releaseDeal} hidden={{ chat_id: chatId }}
              trigger={{ labelKey: `${e}releaseButton` }} triggerClassName={BTN_PRIMARY}
              titleKey={`${e}releaseConfirmTitle`} bodyKey={`${e}releaseConfirmBody`}
              confirmKey={`${e}releaseConfirmButton`} successKey={`${e}releaseDone`}
            />
          ) : null}
          <ConfirmActionForm
            action={cancelEscrow} hidden={{ chat_id: chatId }}
            trigger={{ labelKey: `${e}cancelButton` }} triggerClassName={BTN_DANGER}
            titleKey={`${e}cancelConfirmTitle`}
            bodyKey={stage === "working" && role === "company" ? `${e}cancelConfirmAfterBody` : `${e}cancelConfirmBeforeBody`}
            confirmKey={`${e}cancelConfirmButton`} successKey={`${e}cancelDone`} tone="danger"
          />
        </div>
      </div>
    );
  })();

  return (
    <GlassPanel className="p-5">
      <h2 className="text-base font-semibold text-fg">{t(WALLET_PAUSED && stage === "none" ? `${e}directTitle` : `${e}title`)}</h2>
      <div className="mt-3">{body}</div>
    </GlassPanel>
  );
}

function FundForm({ chatId, availableCents, suggestedAmount }: { chatId: string; availableCents: number; suggestedAmount: number | null }) {
  const { t } = useTranslation();
  const e = "wallet.escrow.";
  const amount = suggestedAmount && suggestedAmount > 0 ? suggestedAmount : 0;
  const split = splitDeal(Math.round(amount * 100));
  const enough = amount > 0 && availableCents >= split.companyPaysCents;
  return (
    <div className="space-y-3">
      <ConfirmActionForm
        action={fundDeal} hidden={{ chat_id: chatId }} className="space-y-3"
        trigger={{ labelKey: `${e}fundButton` }} triggerClassName={BTN_PRIMARY}
        titleKey={`${e}fundConfirmTitle`} bodyKey={`${e}fundConfirmBody`}
        confirmKey={`${e}fundConfirmButton`} successKey={`${e}fundDone`}
        params={{ total: formatCents(split.companyPaysCents), amount: formatCents(split.amountCents), fee: formatCents(split.companyFeeCents) }}
      >
        <label className="block text-sm text-fg">
          {t(`${e}amountLabel`)}
          <input name="amount" inputMode="decimal" required defaultValue={amount ? String(amount) : ""} className={`${FIELD} mt-1`} />
        </label>
        {amount > 0 ? (
          <p className="text-xs text-fg-muted">
            {t(`${e}companyFundBody`, { amount: formatCents(split.amountCents), fee: formatCents(split.companyFeeCents), total: formatCents(split.companyPaysCents) })}
          </p>
        ) : null}
      </ConfirmActionForm>
      {amount > 0 && !enough ? (
        <p className="text-xs text-warning">
          {t(`${e}lowBalance`, { available: formatCents(availableCents) })}{" "}
          <Link href="/wallet" className="underline underline-offset-4">{t(`${e}openWallet`)}</Link>
        </p>
      ) : null}
    </div>
  );
}
