"use client";

import { useTranslation } from "@/components/LocaleProvider";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { GlassPanel } from "@/components/ui/GlassPanel";
import {
  markFeePaid,
  markPublished,
  respondPayment,
  setFeeLink,
  setFeeOutcome,
  setPayoutDetails,
  submitPaymentProof,
} from "@/app/(app)/collaborations/actions";
import { addWorkingDays, paymentActions, paymentStage, type PaymentStage } from "@/lib/collab/payments";
import { day } from "@/lib/collab/display";
import { dealPayments, dollarsToCents, formatCents } from "@/lib/wallet/money";
import type { Collaboration, Deliverable } from "@/lib/types/database";
import { BTN_DANGER, BTN_GHOST, BTN_PRIMARY, SELECT_CLASS, TextArea, TextInput } from "./ui";

/** The five steps, in order, with the stage each one is current in. */
const STEPS: { key: string; current: PaymentStage[] }[] = [
  { key: "fee", current: ["fee_due"] },
  { key: "work", current: ["working"] },
  { key: "pay", current: ["payment_due", "disputed"] },
  { key: "confirm", current: ["awaiting_receipt"] },
  { key: "publish", current: ["publish"] },
];
const ORDER: PaymentStage[] = ["fee_due", "working", "payment_due", "awaiting_receipt", "publish", "done"];

/** Days the company has to pay after approval: clause 7.2's maximum. */
const PAY_WITHIN_WORKING_DAYS = 5;

/**
 * The deal's money, under the deal contract of 2026-12-26 (migration 0062).
 * Green Light never receives the deal money: the company pays Green Light the
 * platform fee (its share and the creator's) before the deal starts, then pays
 * the creator directly and records the proof; the creator confirms.
 */
export function DealPaymentPanel({
  side,
  isAdmin,
  collaboration: c,
  deliverables,
}: {
  side: "company" | "creator" | null;
  isAdmin: boolean;
  collaboration: Collaboration;
  deliverables: Deliverable[];
}) {
  const { t, locale } = useTranslation();
  const cents = dollarsToCents(c.agreed_amount_usd);
  const stage = paymentStage(c, deliverables);
  if (stage === "none" || cents === null) return null;

  const money = dealPayments(cents, c.fee_company_bps, c.fee_creator_bps);
  const fmt = (v: number) => formatCents(v, locale === "ar" ? "ar-EG" : "en-US");
  const pct = (bps: number) => `${bps / 100}%`;
  const fees = {
    platformFee: pct(c.fee_company_bps + c.fee_creator_bps),
    companyFee: pct(c.fee_company_bps),
    creatorFee: pct(c.fee_creator_bps),
  };
  const can = paymentActions(isAdmin ? "admin" : side ?? "admin", stage, c);
  const viewer = isAdmin && !side ? null : side;
  const hidden = { collaboration_id: c.id };
  // A dispute sends the deal back to the payment step.
  const stepIndex = stage === "disputed" ? 2 : ORDER.indexOf(stage);

  const lastApproval = deliverables.reduce<string | null>((max, d) => (d.approved_at && (!max || d.approved_at > max) ? d.approved_at : max), null);
  const payBy = lastApproval ? addWorkingDays(new Date(lastApproval), PAY_WITHIN_WORKING_DAYS) : null;
  const receiptBy = c.payment_proof_at ? addWorkingDays(new Date(c.payment_proof_at), 3) : null;
  const pendingReview = deliverables.filter((d) => d.status === "submitted" && d.submitted_at);

  return (
    <GlassPanel className="space-y-4 p-5">
      <div>
        <h2 className="text-base font-semibold text-fg">{t("dealPay.title")}</h2>
        <p className="mt-1 text-xs leading-relaxed text-fg-muted">{t("dealPay.lead")}</p>
      </div>

      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        {(
          [
            ["dealPay.amount", money.amountCents, {}],
            ["dealPay.platformFee", money.platformFeeCents, fees],
            ["dealPay.creatorTransfer", money.creatorTransferCents, fees],
            ["dealPay.companyTotal", money.companyTotalCents, fees],
          ] as const
        ).map(([label, v, params]) => (
          <div key={label} className="rounded-control border border-line bg-surface-muted p-3">
            <dt className="text-xs text-fg-muted">{t(label, params)}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-fg" dir="ltr">{fmt(v)}</dd>
          </div>
        ))}
      </dl>

      {stage !== "cancelled" ? (
        <ol className="space-y-1.5 text-sm">
          {STEPS.map((s, i) => {
            const current = s.current.includes(stage);
            const done = !current && stepIndex > i;
            return (
              <li key={s.key} className={current ? "font-semibold text-fg" : done ? "text-success" : "text-fg-muted"}>
                {done ? "✓" : current ? "●" : "○"} {t(`dealPay.steps.${s.key}`, fees)}
              </li>
            );
          })}
        </ol>
      ) : null}

      {/* What this stage means for the person reading it. */}
      <div className="rounded-control border border-line bg-surface-soft p-3 text-sm leading-relaxed text-fg-secondary">
        {stage === "fee_due" ? (
          viewer === "company" ? (
            <div className="space-y-3">
              <p>{t("dealPay.fee.company", { fee: fmt(money.platformFeeCents), ...fees })}</p>
              {c.fee_link ? (
                <a href={c.fee_link} target="_blank" rel="noopener noreferrer nofollow" className={BTN_PRIMARY}>
                  {t("dealPay.fee.payButton", { fee: fmt(money.platformFeeCents) })}
                </a>
              ) : (
                <p className="text-xs text-fg-muted">{t("dealPay.fee.linkSoon")}</p>
              )}
            </div>
          ) : viewer === "creator" ? (
            <p>{t("dealPay.fee.creator", fees)}</p>
          ) : (
            <p>{t("dealPay.fee.admin", { fee: fmt(money.platformFeeCents) })}</p>
          )
        ) : stage === "working" ? (
          <div className="space-y-1">
            <p>{t(viewer === "creator" ? "dealPay.work.creator" : "dealPay.work.company")}</p>
            {pendingReview.map((d) => (
              <p key={d.id} className="text-xs text-fg-muted">
                {t("dealPay.work.deemedOn", { title: d.title, date: day(addWorkingDays(new Date(d.submitted_at as string), 3).toISOString()) })}
              </p>
            ))}
          </div>
        ) : stage === "payment_due" ? (
          <p>
            {t(viewer === "creator" ? "dealPay.pay.creator" : "dealPay.pay.company", {
              amount: fmt(money.creatorTransferCents),
              date: payBy ? day(payBy.toISOString()) : "—",
              ...fees,
            })}
          </p>
        ) : stage === "awaiting_receipt" ? (
          <div className="space-y-1">
            <p>{t(viewer === "creator" ? "dealPay.confirm.creator" : "dealPay.confirm.company", { date: receiptBy ? day(receiptBy.toISOString()) : "—" })}</p>
          </div>
        ) : stage === "disputed" ? (
          <div className="space-y-1">
            <p>{t(viewer === "creator" ? "dealPay.disputed.creator" : "dealPay.disputed.company")}</p>
            {c.payment_dispute_note ? (
              <p dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere] text-fg">{c.payment_dispute_note}</p>
            ) : null}
          </div>
        ) : stage === "publish" ? (
          <p>{t(viewer === "creator" ? "dealPay.publish.creator" : "dealPay.publish.company")}{c.payment_received_deemed ? ` ${t("dealPay.publish.deemed")}` : ""}</p>
        ) : stage === "done" ? (
          <div className="space-y-1">
            <p>{t("dealPay.done")}</p>
            {c.published_url ? (
              <a href={c.published_url} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className="break-all text-info underline">{c.published_url}</a>
            ) : null}
          </div>
        ) : (
          <p>{t(`dealPay.cancelled.${c.fee_outcome ?? "none"}`, fees)}</p>
        )}
      </div>

      {/* The proof of transfer, once recorded. */}
      {c.payment_proof_at ? (
        <div className="space-y-1 rounded-control border border-line p-3 text-sm">
          <p className="text-xs text-fg-muted">{t("dealPay.proof.title")} · {day(c.payment_proof_at)}</p>
          <p className="text-fg">
            {t("dealPay.proof.line", {
              amount: c.payment_amount_usd !== null ? fmt(Math.round(Number(c.payment_amount_usd) * 100)) : "—",
              reference: c.payment_reference ?? "—",
              date: c.payment_date ? day(c.payment_date) : "—",
            })}
          </p>
          {c.payment_proof_url ? (
            <a href={c.payment_proof_url} target="_blank" rel="noopener noreferrer nofollow" className="text-xs text-info underline">{t("dealPay.proof.receipt")}</a>
          ) : null}
          {c.payment_received_at ? (
            <p className="text-xs text-success">
              ✓ {t(c.payment_received_deemed ? "dealPay.proof.deemedReceived" : "dealPay.proof.received", { date: day(c.payment_received_at) })}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Where the creator is paid: written by the creator, read by the company. */}
      {stage !== "cancelled" && stage !== "done" ? (
        <div className="space-y-2 text-sm">
          <p className="text-xs font-medium text-fg-secondary">{t("dealPay.payout.title")}</p>
          {c.payout_details ? (
            <p dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere] text-fg">{c.payout_details}</p>
          ) : (
            <p className="text-xs text-fg-muted">{t(viewer === "creator" ? "dealPay.payout.emptyCreator" : "dealPay.payout.empty")}</p>
          )}
          {can.payoutDetails ? (
            <details className="rounded-control border border-line p-3">
              <summary className="cursor-pointer text-sm text-fg">{t(c.payout_details ? "dealPay.payout.edit" : "dealPay.payout.add")}</summary>
              <ConfirmActionForm
                action={setPayoutDetails}
                hidden={hidden}
                trigger={{ labelKey: "dealPay.payout.save" }}
                triggerClassName={BTN_GHOST}
                titleKey="dealPay.payout.saveTitle"
                bodyKey="dealPay.payout.saveBody"
                confirmKey="dealPay.payout.save"
                successKey="dealPay.payout.saved"
                className="mt-3 space-y-3"
              >
                <TextArea id="payout-details" name="details" labelKey="dealPay.payout.field" hintKey="dealPay.payout.hint" required minLength={3} maxLength={300} rows={2} defaultValue={c.payout_details ?? ""} />
              </ConfirmActionForm>
            </details>
          ) : null}
        </div>
      ) : null}

      {can.submitProof ? (
        <ConfirmActionForm
          action={submitPaymentProof}
          hidden={hidden}
          trigger={{ labelKey: "dealPay.proof.submit" }}
          triggerClassName={BTN_PRIMARY}
          titleKey="dealPay.proof.submitTitle"
          bodyKey="dealPay.proof.submitBody"
          confirmKey="dealPay.proof.submit"
          successKey="dealPay.proof.submitted"
          className="space-y-3 rounded-control border border-line p-3"
        >
          <TextInput id="pay-amount" name="amount" labelKey="dealPay.proof.amount" required inputMode="decimal" dir="ltr" defaultValue={(money.creatorTransferCents / 100).toFixed(2)} />
          <TextInput id="pay-ref" name="reference" labelKey="dealPay.proof.reference" required minLength={2} maxLength={120} dir="ltr" />
          <TextInput id="pay-date" name="date" type="date" labelKey="dealPay.proof.date" required />
          <TextInput id="pay-url" name="url" type="url" labelKey="dealPay.proof.url" hintKey="dealPay.proof.urlHint" dir="ltr" maxLength={500} pattern="https://.*" />
        </ConfirmActionForm>
      ) : null}

      {can.respondPayment ? (
        <div className="flex flex-wrap gap-2">
          <ConfirmActionForm
            action={respondPayment}
            hidden={{ ...hidden, decision: "confirm" }}
            trigger={{ labelKey: "dealPay.confirm.yes" }}
            triggerClassName={BTN_PRIMARY}
            titleKey="dealPay.confirm.yesTitle"
            bodyKey="dealPay.confirm.yesBody"
            params={{ amount: c.payment_amount_usd !== null ? fmt(Math.round(Number(c.payment_amount_usd) * 100)) : "—" }}
            confirmKey="dealPay.confirm.yes"
            successKey="dealPay.confirm.yesDone"
            className="flex flex-wrap items-center gap-2"
          />
          <details className="w-full rounded-control border border-line p-3">
            <summary className="cursor-pointer text-sm text-danger">{t("dealPay.confirm.no")}</summary>
            <ConfirmActionForm
              action={respondPayment}
              hidden={{ ...hidden, decision: "dispute" }}
              trigger={{ labelKey: "dealPay.confirm.no" }}
              triggerClassName={BTN_DANGER}
              titleKey="dealPay.confirm.noTitle"
              bodyKey="dealPay.confirm.noBody"
              confirmKey="dealPay.confirm.no"
              successKey="dealPay.confirm.noDone"
              tone="danger"
              className="mt-3 space-y-3"
            >
              <TextArea id="dispute-note" name="note" labelKey="dealPay.confirm.noField" required minLength={3} maxLength={1000} rows={2} />
            </ConfirmActionForm>
          </details>
        </div>
      ) : null}

      {can.publish ? (
        <ConfirmActionForm
          action={markPublished}
          hidden={hidden}
          trigger={{ labelKey: "dealPay.publish.submit" }}
          triggerClassName={BTN_PRIMARY}
          titleKey="dealPay.publish.submitTitle"
          bodyKey="dealPay.publish.submitBody"
          confirmKey="dealPay.publish.submit"
          successKey="dealPay.publish.done"
          className="space-y-3 rounded-control border border-line p-3"
        >
          <TextInput id="pub-url" name="url" type="url" labelKey="dealPay.publish.url" required dir="ltr" maxLength={500} pattern="https://.*" />
        </ConfirmActionForm>
      ) : null}

      {/* Admin, until Kashier is wired: the fee link, the fee paid, and the fee after a cancellation. */}
      {isAdmin && (can.setFeeLink || can.markFeePaid || can.setFeeOutcome) ? (
        <div className="space-y-3 rounded-control border border-warning/30 bg-warning/5 p-3">
          <p className="text-xs font-semibold text-fg">{t("dealPay.admin.title")}</p>
          {can.setFeeLink ? (
            <ConfirmActionForm
              action={setFeeLink}
              hidden={hidden}
              trigger={{ labelKey: "dealPay.admin.saveLink" }}
              triggerClassName={BTN_GHOST}
              titleKey="dealPay.admin.saveLinkTitle"
              bodyKey="dealPay.admin.saveLinkBody"
              confirmKey="dealPay.admin.saveLink"
              successKey="dealPay.admin.linkSaved"
              className="space-y-3"
            >
              <TextInput id="fee-link" name="link" type="url" labelKey="dealPay.admin.link" required dir="ltr" maxLength={500} pattern="https://.*" defaultValue={c.fee_link ?? ""} />
            </ConfirmActionForm>
          ) : null}
          {can.markFeePaid ? (
            <ConfirmActionForm
              action={markFeePaid}
              hidden={hidden}
              trigger={{ labelKey: "dealPay.admin.markPaid" }}
              triggerClassName={BTN_PRIMARY}
              titleKey="dealPay.admin.markPaidTitle"
              bodyKey="dealPay.admin.markPaidBody"
              params={{ fee: fmt(money.platformFeeCents) }}
              confirmKey="dealPay.admin.markPaid"
              successKey="dealPay.admin.markedPaid"
              className="flex flex-wrap items-center gap-2"
            />
          ) : null}
          {can.setFeeOutcome ? (
            <ConfirmActionForm
              action={setFeeOutcome}
              hidden={hidden}
              trigger={{ labelKey: "dealPay.admin.saveOutcome" }}
              triggerClassName={BTN_GHOST}
              titleKey="dealPay.admin.saveOutcomeTitle"
              bodyKey="dealPay.admin.saveOutcomeBody"
              confirmKey="dealPay.admin.saveOutcome"
              successKey="dealPay.admin.outcomeSaved"
              className="space-y-3"
            >
              <label htmlFor="fee-outcome" className="block text-xs font-medium text-fg-secondary">{t("dealPay.admin.outcome")}</label>
              <select id="fee-outcome" name="outcome" className={SELECT_CLASS} defaultValue="refunded">
                <option value="refunded">{t("dealPay.admin.outcomes.refunded")}</option>
                <option value="credited">{t("dealPay.admin.outcomes.credited")}</option>
                <option value="kept">{t("dealPay.admin.outcomes.kept")}</option>
              </select>
            </ConfirmActionForm>
          ) : null}
        </div>
      ) : null}
    </GlassPanel>
  );
}
