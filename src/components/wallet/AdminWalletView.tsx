"use client";

import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { creditCompany, resolveWithdrawal } from "@/app/(app)/admin/wallet/actions";
import { WALLET_PAUSED, formatCents } from "@/lib/wallet/money";
import { BTN_DANGER, BTN_PRIMARY, FIELD } from "./classes";

export type AdminWalletData = {
  ready: boolean;
  companies: { id: string; name: string; availableCents: number; heldCents: number }[];
  pending: { id: string; creatorName: string; amountCents: number; method: string; details: string; createdAt: string }[];
  platformEarnedCents: number;
};

export function AdminWalletView({ data }: { data: AdminWalletData }) {
  const { t } = useTranslation();
  const a = "wallet.admin.";
  if (!data.ready) {
    return (
      <>
        <SectionHeader title={t(`${a}title`)} description={t(`${a}description`)} />
        <GlassPanel className="p-6"><p className="text-sm text-fg-muted">{t(`${a}notReady`)}</p></GlassPanel>
      </>
    );
  }
  return (
    <>
      <SectionHeader title={t(`${a}title`)} description={t(`${a}description`)} />

      <div className="grid gap-4 lg:grid-cols-2">
        {WALLET_PAUSED ? (
          // Paused (lib/wallet/money.ts): no top-up is recorded while it is.
          <GlassPanel className="p-6">
            <h2 className="text-base font-semibold text-fg">{t(`${a}pausedTitle`)}</h2>
            <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(`${a}pausedBody`)}</p>
          </GlassPanel>
        ) : (
        <GlassPanel className="p-6">
          <h2 className="text-base font-semibold text-fg">{t(`${a}creditTitle`)}</h2>
          <ConfirmActionForm
            action={creditCompany} hidden={{}} className="mt-4 space-y-3"
            trigger={{ labelKey: `${a}creditButton` }} triggerClassName={BTN_PRIMARY}
            titleKey={`${a}creditConfirmTitle`} bodyKey={`${a}creditConfirmBody`}
            confirmKey={`${a}creditConfirmButton`} successKey={`${a}creditDone`}
          >
            <label className="block text-sm text-fg">{t(`${a}company`)}
              <select name="company_id" required className={`${FIELD} mt-1`} defaultValue="">
                <option value="" disabled />
                {data.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="block text-sm text-fg">{t(`${a}amount`)}
              <input name="amount" inputMode="decimal" required className={`${FIELD} mt-1`} />
            </label>
            <label className="block text-sm text-fg">{t(`${a}note`)}
              <input name="note" required minLength={3} maxLength={500} className={`${FIELD} mt-1`} />
              <span className="mt-1 block text-xs text-fg-muted">{t(`${a}noteHint`)}</span>
            </label>
          </ConfirmActionForm>
        </GlassPanel>
        )}

        <GlassPanel className="p-6">
          <p className="text-sm text-fg-muted">{t(`${a}platformEarned`)}</p>
          <p className="mt-1 text-3xl font-semibold text-fg" dir="ltr">{formatCents(data.platformEarnedCents)}</p>
          <h2 className="mt-6 text-base font-semibold text-fg">{t(`${a}balancesTitle`)}</h2>
          {data.companies.length === 0 ? (
            <p className="mt-2 text-sm text-fg-muted">{t(`${a}noCompanies`)}</p>
          ) : (
            <ul className="mt-2 divide-y divide-fg/10 text-sm">
              {data.companies.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-fg">{c.name}</span>
                  <span dir="ltr" className="text-fg-muted">{formatCents(c.availableCents)} / {formatCents(c.heldCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </GlassPanel>
      </div>

      <GlassPanel className="mt-4 p-6">
        <h2 className="text-base font-semibold text-fg">{t(`${a}pendingTitle`)}</h2>
        {data.pending.length === 0 ? (
          <p className="mt-2 text-sm text-fg-muted">{t(`${a}none`)}</p>
        ) : (
          <ul className="mt-3 space-y-4">
            {data.pending.map((w) => (
              <li key={w.id} className="rounded-control border border-fg/10 p-4 text-sm">
                <p className="font-medium text-fg">{w.creatorName} · <span dir="ltr">{formatCents(w.amountCents)}</span></p>
                <p className="mt-1 text-fg-muted">{t(`wallet.methods.${w.method}`)}: <span dir="ltr">{w.details}</span></p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <ConfirmActionForm
                    action={resolveWithdrawal} hidden={{ withdrawal_id: w.id, outcome: "paid" }}
                    trigger={{ labelKey: `${a}markPaid` }} triggerClassName={BTN_PRIMARY}
                    titleKey={`${a}payTitle`} bodyKey={`${a}payBody`} confirmKey={`${a}payConfirm`} successKey={`${a}done`}
                  />
                  <ConfirmActionForm
                    action={resolveWithdrawal} hidden={{ withdrawal_id: w.id, outcome: "rejected" }}
                    trigger={{ labelKey: `${a}reject` }} triggerClassName={BTN_DANGER} tone="danger"
                    titleKey={`${a}rejectTitle`} bodyKey={`${a}rejectBody`} confirmKey={`${a}rejectConfirm`} successKey={`${a}done`}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>
    </>
  );
}
