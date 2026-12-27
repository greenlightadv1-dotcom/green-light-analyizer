/**
 * The deal's money steps (migration 0062, deal contract of 2026-12-26). Pure,
 * so it is unit-tested directly. The database functions enforce the same
 * order; this module only decides what each side sees and which buttons show.
 */
import type { CollaborationStatus, DeliverableStatus } from "../types/database.ts";

export type PaymentStage =
  /** Not agreed yet: nothing is due. */
  | "none"
  /** Agreed: the company owes Green Light the platform fee. */
  | "fee_due"
  /** Fee paid: the creator is working; drafts are submitted and approved. */
  | "working"
  /** Every draft approved: the company pays the creator and records the proof. */
  | "payment_due"
  /** Proof recorded: the creator confirms receipt or disputes. */
  | "awaiting_receipt"
  /** The creator said the money did not arrive (or arrived short). */
  | "disputed"
  /** The creator has the money: they publish. */
  | "publish"
  /** Published (or completed). */
  | "done"
  | "cancelled";

export type PaymentRow = {
  status: CollaborationStatus;
  fee_paid_at: string | null;
  payment_proof_at: string | null;
  payment_disputed_at: string | null;
  payment_received_at: string | null;
  published_at: string | null;
};

export function paymentStage(c: PaymentRow, deliverables: { status: DeliverableStatus }[]): PaymentStage {
  if (c.status === "cancelled") return "cancelled";
  if (c.status === "negotiating") return "none";
  if (c.status === "completed" || c.published_at) return "done";
  if (!c.fee_paid_at) return "fee_due";
  if (c.payment_received_at) return "publish";
  if (c.payment_proof_at && c.payment_disputed_at) return "disputed";
  if (c.payment_proof_at) return "awaiting_receipt";
  const allApproved = deliverables.length > 0 && deliverables.every((d) => d.status === "approved");
  return allApproved ? "payment_due" : "working";
}

/** Which money-step buttons a side gets (mirrors 0062). */
export function paymentActions(side: "company" | "creator" | "admin", stage: PaymentStage, c: { fee_outcome: string | null }) {
  return {
    setFeeLink: side === "admin" && stage === "fee_due",
    markFeePaid: side === "admin" && stage === "fee_due",
    setFeeOutcome: side === "admin" && stage === "cancelled" && (c.fee_outcome === "refund_due" || c.fee_outcome === "kept"),
    payoutDetails: side === "creator" && ["fee_due", "working", "payment_due", "awaiting_receipt", "disputed"].includes(stage),
    submitProof: side === "company" && (stage === "payment_due" || stage === "disputed"),
    respondPayment: side === "creator" && stage === "awaiting_receipt",
    publish: side === "creator" && stage === "publish",
  };
}

/**
 * The moment a working-day deadline ends: `days` working days after `from`,
 * skipping Friday and Saturday on Cairo calendar days, at the same time of
 * day. Mirrors private.add_working_days in 0062 (public holidays are not
 * known to either).
 */
export function addWorkingDays(from: Date, days: number): Date {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", weekday: "short" });
  let d = new Date(from.getTime());
  let left = Math.max(0, Math.floor(days));
  while (left > 0) {
    d = new Date(d.getTime() + 24 * 60 * 60 * 1000);
    const wd = fmt.format(d);
    if (wd !== "Fri" && wd !== "Sat") left -= 1;
  }
  return d;
}

/** Map a 0062 refusal that the 0026 map doesn't know. */
export const PAYMENT_ERROR_CODES = ["fee_unpaid", "payment_open", "not_allowed"] as const;
