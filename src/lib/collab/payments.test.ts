import test from "node:test";
import assert from "node:assert/strict";
import { addWorkingDays, paymentActions, paymentStage, type PaymentRow } from "./payments.ts";
import { dealPayments, splitDeal } from "../wallet/money.ts";

const row = (over: Partial<PaymentRow> = {}): PaymentRow => ({
  status: "active",
  fee_paid_at: null,
  payment_proof_at: null,
  payment_disputed_at: null,
  payment_received_at: null,
  published_at: null,
  ...over,
});

test("the 10% platform fee and the direct transfer add up to the same totals as the split", () => {
  const p = dealPayments(50_000);
  assert.equal(p.platformFeeCents, 5_000, "10% of $500");
  assert.equal(p.creatorTransferCents, 47_500, "$500 minus the creator's 5%");
  assert.equal(p.companyTotalCents, 52_500, "$500 plus the company's 5%");
  const s = splitDeal(50_000);
  assert.equal(p.companyTotalCents, s.companyPaysCents);
  assert.equal(p.creatorTransferCents, s.creatorGetsCents);
  // Rates locked on the deal's row win over today's constants.
  // A deal agreed at the old 4% + 3% keeps them.
  assert.equal(dealPayments(100_000, 400, 300).platformFeeCents, 7_000);
  // Rounding: each share rounds on its own, like the database.
  const odd = dealPayments(12_345);
  assert.equal(odd.platformFeeCents, odd.companyFeeCents + odd.creatorFeeCents);
  assert.equal(odd.companyTotalCents, odd.platformFeeCents + odd.creatorTransferCents);
});

test("payment stage follows the contract's order", () => {
  assert.equal(paymentStage(row({ status: "negotiating" }), []), "none");
  assert.equal(paymentStage(row(), [{ status: "pending" }]), "fee_due");
  const paid = { fee_paid_at: "2026-12-26T10:00:00Z" };
  assert.equal(paymentStage(row(paid), [{ status: "submitted" }]), "working");
  assert.equal(paymentStage(row(paid), []), "working", "no deliverables yet");
  assert.equal(paymentStage(row(paid), [{ status: "approved" }]), "payment_due");
  const proof = { ...paid, payment_proof_at: "2026-12-27T10:00:00Z" };
  assert.equal(paymentStage(row(proof), [{ status: "approved" }]), "awaiting_receipt");
  assert.equal(paymentStage(row({ ...proof, payment_disputed_at: "2026-12-28T10:00:00Z" }), [{ status: "approved" }]), "disputed");
  assert.equal(paymentStage(row({ ...proof, payment_received_at: "2026-12-28T10:00:00Z" }), [{ status: "approved" }]), "publish");
  assert.equal(paymentStage(row({ ...proof, payment_received_at: "x", published_at: "y" }), []), "done");
  assert.equal(paymentStage(row({ status: "completed" }), []), "done");
  assert.equal(paymentStage(row({ status: "cancelled" }), []), "cancelled");
});

test("each side gets only its own money step", () => {
  const none = { fee_outcome: null };
  assert.equal(paymentActions("company", "fee_due", none).markFeePaid, false, "only an admin marks the fee paid");
  assert.equal(paymentActions("admin", "fee_due", none).markFeePaid, true);
  assert.equal(paymentActions("admin", "working", none).markFeePaid, false);
  assert.equal(paymentActions("company", "payment_due", none).submitProof, true);
  assert.equal(paymentActions("company", "disputed", none).submitProof, true, "a new proof after a dispute");
  assert.equal(paymentActions("creator", "payment_due", none).submitProof, false);
  assert.equal(paymentActions("creator", "awaiting_receipt", none).respondPayment, true);
  assert.equal(paymentActions("company", "awaiting_receipt", none).respondPayment, false);
  assert.equal(paymentActions("creator", "publish", none).publish, true);
  assert.equal(paymentActions("creator", "working", none).publish, false, "no publishing before the money arrives");
  assert.equal(paymentActions("creator", "publish", none).payoutDetails, false, "paid: nothing left to change");
  assert.equal(paymentActions("admin", "cancelled", { fee_outcome: "refund_due" }).setFeeOutcome, true);
  assert.equal(paymentActions("admin", "cancelled", { fee_outcome: "refunded" }).setFeeOutcome, false);
});

test("working days skip Friday and Saturday", () => {
  // Thursday 24 Dec 2026, noon in Cairo (10:00 UTC) + 3 working days = Tuesday 29 Dec.
  assert.equal(addWorkingDays(new Date("2026-12-24T10:00:00Z"), 3).toISOString(), "2026-12-29T10:00:00.000Z");
  // Sunday + 3 = Wednesday.
  assert.equal(addWorkingDays(new Date("2026-12-27T10:00:00Z"), 3).toISOString(), "2026-12-30T10:00:00.000Z");
  assert.equal(addWorkingDays(new Date("2026-12-27T10:00:00Z"), 0).toISOString(), "2026-12-27T10:00:00.000Z");
});
