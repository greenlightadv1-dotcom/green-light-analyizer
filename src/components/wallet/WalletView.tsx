"use client";

import Link from "next/link";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { requestWithdrawal } from "@/app/(app)/wallet/actions";
import { DISCORD_INVITE_URL, WHATSAPP_URL } from "@/lib/constants/contact";
import { MIN_WITHDRAWAL_CENTS, WALLET_PAUSED, WITHDRAWAL_METHODS, formatCents, splitDeal } from "@/lib/wallet/money";
import { COMPANY_COMMISSION, CREATOR_COMMISSION, PLATFORM_FEE } from "@/lib/plans";
import { BTN_PRIMARY, BTN_QUIET, FIELD } from "./classes";

type Entry = { id: number; kind: string; available_delta: number; held_delta: number; created_at: string };
type Withdrawal = { id: string; amount_cents: number; method: string; status: "pending" | "paid" | "rejected"; created_at: string };

export function WalletView({
  role, availableCents, heldCents, entries, withdrawals, basePath = "",
}: {
  role: "creator" | "company";
  /** Link prefix, so the UI preview stays within /preview. */
  basePath?: string;
  availableCents: number;
  heldCents: number;
  entries: Entry[];
  withdrawals: Withdrawal[];
}) {
  const { t, locale } = useTranslation();
  const isCreator = role === "creator";
  if (WALLET_PAUSED) return <WalletComingSoon isCreator={isCreator} />;
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short" });
  const how = (isCreator ? [1, 2, 3, 4] : [1, 2, 3, 4]).map((n) => t(`wallet.${isCreator ? "howCreator" : "howCompany"}${n}`));

  return (
    <>
      <SectionHeader
        title={t("wallet.title")}
        description={t(isCreator ? "wallet.descriptionCreator" : "wallet.descriptionCompany")}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <GlassPanel className="p-6">
          <p className="text-sm text-fg-muted">{t("wallet.available")}</p>
          <p className="mt-1 text-3xl font-semibold text-fg" dir="ltr">{formatCents(availableCents)}</p>
          <p className="mt-1 text-sm text-fg-muted">{t(isCreator ? "wallet.availableHintCreator" : "wallet.availableHintCompany")}</p>
        </GlassPanel>
        <GlassPanel className="p-6">
          <p className="text-sm text-fg-muted">{t("wallet.held")}</p>
          <p className="mt-1 text-3xl font-semibold text-fg" dir="ltr">{formatCents(heldCents)}</p>
          <p className="mt-1 text-sm text-fg-muted">{t(isCreator ? "wallet.heldHintCreator" : "wallet.heldHintCompany")}</p>
        </GlassPanel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <GlassPanel className="p-6">
          <h2 className="text-base font-semibold text-fg">{t("wallet.howTitle")}</h2>
          <ol className="mt-3 space-y-2 text-sm leading-relaxed text-fg-muted">
            {how.map((line, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-green/15 text-xs font-semibold text-accent">{i + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
          {(() => {
            const ex = splitDeal(50_000);
            return (
              <div className="mt-4 rounded-control bg-brand-green/10 p-3">
                <p className="text-sm font-medium text-fg">{t("wallet.exampleTitle", { amount: formatCents(ex.amountCents) })}</p>
                <p className="mt-1 text-sm text-fg-muted">
                  {t("wallet.exampleBody", { company: formatCents(ex.companyPaysCents), creator: formatCents(ex.creatorGetsCents), platform: formatCents(ex.platformKeepsCents) })}
                </p>
              </div>
            );
          })()}
          <Link href="/how-money-works" className="mt-4 inline-block text-sm font-semibold text-accent underline-offset-4 hover:underline">
            {t("wallet.moneyLink")}
          </Link>
        </GlassPanel>

        {isCreator ? (
          <GlassPanel className="p-6">
            <h2 className="text-base font-semibold text-fg">{t("wallet.withdrawTitle")}</h2>
            <p className="mt-1 text-sm text-fg-muted">{t("wallet.withdrawNote", { min: formatCents(MIN_WITHDRAWAL_CENTS) })}</p>
            <ConfirmActionForm
              action={requestWithdrawal} hidden={{}} className="mt-4 space-y-3"
              trigger={{ labelKey: "wallet.withdrawButton" }} triggerClassName={BTN_PRIMARY}
              titleKey="wallet.withdrawConfirmTitle" bodyKey="wallet.withdrawConfirmBody"
              confirmKey="wallet.withdrawConfirmButton" successKey="wallet.withdrawDone"
            >
              <label className="block text-sm text-fg">{t("wallet.amountLabel")}
                <input name="amount" inputMode="decimal" required className={`${FIELD} mt-1`} />
              </label>
              <label className="block text-sm text-fg">{t("wallet.methodLabel")}
                <select name="method" required className={`${FIELD} mt-1`} defaultValue="instapay">
                  {WITHDRAWAL_METHODS.map((m) => <option key={m} value={m}>{t(`wallet.methods.${m}`)}</option>)}
                </select>
              </label>
              <label className="block text-sm text-fg">{t("wallet.detailsLabel")}
                <input name="details" required minLength={3} maxLength={200} className={`${FIELD} mt-1`} />
                <span className="mt-1 block text-xs text-fg-muted">{t("wallet.detailsHint")}</span>
              </label>
            </ConfirmActionForm>
          </GlassPanel>
        ) : (
          <GlassPanel className="p-6">
            <h2 className="text-base font-semibold text-fg">{t("wallet.topUpTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t("wallet.topUpBody")}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={BTN_PRIMARY}>{t("wallet.topUpCta")}</a>
              <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={BTN_QUIET}>Discord</a>
            </div>
          </GlassPanel>
        )}
      </div>

      {isCreator && withdrawals.length ? (
        <GlassPanel className="mt-4 p-6">
          <h2 className="text-base font-semibold text-fg">{t("wallet.withdrawalsTitle")}</h2>
          <ul className="mt-3 divide-y divide-fg/10 text-sm">
            {withdrawals.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-fg">{formatCents(w.amount_cents)} · {t(`wallet.methods.${w.method}`)}</span>
                <span className="text-fg-muted">{t(`wallet.withdrawalStatus.${w.status}`)} · {date(w.created_at)}</span>
              </li>
            ))}
          </ul>
        </GlassPanel>
      ) : null}

      <GlassPanel className="mt-4 p-6">
        <h2 className="text-base font-semibold text-fg">{t("wallet.activityTitle")}</h2>
        {entries.length === 0 ? (
          // An empty wallet points to where money comes from, not a dead end.
          <div className="mt-2 space-y-3">
            <p className="text-sm text-fg-muted">{t("wallet.noActivity")}</p>
            <Link href={`${basePath}${isCreator ? "/opportunities" : "/discover"}`} className={BTN_QUIET}>
              {t(isCreator ? "wallet.emptyCtaCreator" : "wallet.emptyCtaCompany")}
            </Link>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-fg/10 text-sm">
            {entries.map((en) => {
              const delta = en.available_delta + en.held_delta;
              return (
                <li key={en.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-fg">{t(`wallet.kinds.${en.kind}`)} <span className="text-fg-muted">· {date(en.created_at)}</span></span>
                  <span dir="ltr" className={delta > 0 ? "font-medium text-success" : "text-fg-muted"}>
                    {delta > 0 ? "+" : ""}{formatCents(delta)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </GlassPanel>
    </>
  );
}

/**
 * The wallet while it is paused (lib/wallet/money.ts): no balance, no top-up
 * and no withdrawal form, only how a deal is paid for now.
 */
function WalletComingSoon({ isCreator }: { isCreator: boolean }) {
  const { t } = useTranslation();
  const fees = { creatorFee: CREATOR_COMMISSION, companyFee: COMPANY_COMMISSION, platformFee: PLATFORM_FEE };
  return (
    <>
      <SectionHeader title={t("wallet.title")} description={t("wallet.soon.title")} />
      <GlassPanel className="p-6">
        <span className="inline-block rounded-full bg-brand-green/15 px-3 py-1 text-xs font-semibold text-accent">{t("wallet.soon.badge")}</span>
        <h2 className="mt-3 text-base font-semibold text-fg">{t("wallet.soon.title")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">
          {t("wallet.soon.body", fees)}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">{t(isCreator ? "wallet.soon.creator" : "wallet.soon.company", fees)}</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={BTN_PRIMARY}>{t("wallet.soon.help")}</a>
          <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={BTN_QUIET}>Discord</a>
          <Link href="/how-money-works" className="ms-1 text-sm font-semibold text-accent underline-offset-4 hover:underline">
            {t("wallet.soon.more")}
          </Link>
        </div>
      </GlassPanel>
    </>
  );
}
