/**
 * The deal's progress line and money status in the Deal Room (v0.1.1, owner's
 * release plan, 12 January 2027). Pure, so it is unit-tested directly.
 *
 * Three kinds of room:
 *
 *   - "email": an offer that came by email or the Manual Analyzer (no company
 *     account). The sponsor pays the creator directly, outside Green Light.
 *   - "inapp": an offer a company sent from Discover. The site already tells
 *     both sides the 10% fee arrangement (wallet.escrow.direct*); the line
 *     follows the room's status.
 *   - "collab": a room opened by a collaboration (0026). Its money steps are
 *     the deal contract's (0062, lib/collab/payments.ts), and the actions stay
 *     on the collaboration page; the room shows where the deal is and links
 *     there.
 *
 * Green Light never receives, holds or moves deal money (0062's header), so no
 * line here says the money is "held", "protected" or "guaranteed".
 */
import { addWorkingDays, paymentStage, type PaymentRow, type PaymentStage } from "../collab/payments.ts";
import type { DealStatus, DeliverableStatus } from "../types/database.ts";

export type StepState = "done" | "current" | "todo" | "problem";
export type ProgressStep = { key: string; state: StepState };
export type MoneyLine = { key: string; params?: Record<string, string | number> };

export type DealProgress = {
  kind: "email" | "inapp" | "collab";
  steps: ProgressStep[];
  money: MoneyLine;
  /** A deadline that matters to the viewer now, ISO; null when none. */
  dueAt: string | null;
  /** The collaboration page, where the money steps' buttons are. */
  collabId: string | null;
  cancelled: boolean;
};

export type ProgressCollab = PaymentRow & {
  id: string;
  agreed_amount_usd: number | string | null;
  fee_company_bps: number;
  fee_creator_bps: number;
  payment_amount_usd?: number | string | null;
};

export type ProgressDeliverable = {
  status: DeliverableStatus;
  submitted_at: string | null;
  approved_at: string | null;
};

const ROOM_STEPS = ["offer", "negotiating", "agreed", "paid"] as const;
const COLLAB_STEPS = ["terms", "fee", "work", "pay", "confirm", "publish"] as const;
/** Clause 7.2: the company pays within 5 working days of approving the last draft. */
export const PAY_WITHIN_WORKING_DAYS = 5;
/** Clauses 4.2 and 7.3: 3 working days to review a draft or confirm a transfer. */
export const ANSWER_WITHIN_WORKING_DAYS = 3;

function line(steps: readonly string[], current: number, problem = false): ProgressStep[] {
  return steps.map((key, i) => ({
    key,
    state: i < current ? "done" : i === current ? (problem ? "problem" : "current") : "todo",
  }));
}

function roomIndex(status: DealStatus | null): number {
  switch (status) {
    case "negotiating":
      return 1;
    case "agreed":
    case "disputed":
      return 2;
    case "paid":
      return ROOM_STEPS.length; // every step done
    default:
      return 0;
  }
}

function usd(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

function toCents(v: number | string | null | undefined): number | null {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

export function dealProgress(input: {
  dealStatus: DealStatus | null;
  /** The room has a company account on the other side (an in-app deal). */
  inApp: boolean;
  viewer: "creator" | "company" | "admin";
  collaboration: ProgressCollab | null;
  deliverables: ProgressDeliverable[];
}): DealProgress {
  const { viewer } = input;
  const c = input.collaboration;

  if (!c) {
    const status = input.dealStatus ?? "new";
    const steps = line(ROOM_STEPS, roomIndex(status), status === "disputed");
    let money: MoneyLine;
    if (status === "paid") money = { key: "paid" };
    else if (status === "disputed") money = { key: "disputed" };
    else if (!input.inApp) money = { key: status === "agreed" ? "emailAgreed" : "emailOpen" };
    else money = { key: viewer === "company" ? "inappCompany" : viewer === "creator" ? "inappCreator" : "inappOther" };
    return { kind: input.inApp ? "inapp" : "email", steps, money, dueAt: null, collabId: null, cancelled: false };
  }

  const stage: PaymentStage = paymentStage(c, input.deliverables);
  if (stage === "cancelled") {
    return { kind: "collab", steps: [], money: { key: "cancelled" }, dueAt: null, collabId: c.id, cancelled: true };
  }

  const index: Record<PaymentStage, number> = {
    none: 0,
    fee_due: 1,
    working: 2,
    payment_due: 3,
    disputed: 3,
    awaiting_receipt: 4,
    publish: 5,
    done: COLLAB_STEPS.length,
    cancelled: 0,
  };
  const steps = line(COLLAB_STEPS, index[stage], stage === "disputed");

  const amount = toCents(c.agreed_amount_usd);
  const creatorBps = c.fee_creator_bps;
  const companyBps = c.fee_company_bps;
  const params: Record<string, string | number> = {};
  if (amount !== null) {
    const creatorFee = Math.round((amount * creatorBps) / 10_000);
    const platformFee = Math.round((amount * (creatorBps + companyBps)) / 10_000);
    params.amount = usd(amount);
    params.net = usd(amount - creatorFee);
    params.fee = usd(platformFee);
    params.pct = `${(creatorBps + companyBps) / 100}%`;
    params.creatorPct = `${creatorBps / 100}%`;
  }
  const paid = toCents(c.payment_amount_usd ?? null);
  if (paid !== null) params.paid = usd(paid);

  let dueAt: Date | null = null;
  const lastApproval = input.deliverables.reduce<string | null>(
    (max, d) => (d.approved_at && (!max || d.approved_at > max) ? d.approved_at : max),
    null,
  );
  const oldestSubmitted = input.deliverables
    .filter((d) => d.status === "submitted" && d.submitted_at)
    .reduce<string | null>((min, d) => (!min || (d.submitted_at as string) < min ? (d.submitted_at as string) : min), null);

  const side = viewer === "admin" ? "Other" : viewer === "company" ? "Company" : "Creator";
  let key: string;
  switch (stage) {
    case "none":
      key = "collabTerms";
      break;
    case "fee_due":
      key = `fee${side}`;
      break;
    case "working":
      if (oldestSubmitted) {
        key = `review${side}`;
        dueAt = addWorkingDays(new Date(oldestSubmitted), ANSWER_WITHIN_WORKING_DAYS);
      } else key = `work${side}`;
      break;
    case "payment_due":
      key = `pay${side}`;
      if (lastApproval) dueAt = addWorkingDays(new Date(lastApproval), PAY_WITHIN_WORKING_DAYS);
      break;
    case "disputed":
      key = `disputedCollab${side}`;
      break;
    case "awaiting_receipt":
      key = `confirm${side}`;
      if (c.payment_proof_at) dueAt = addWorkingDays(new Date(c.payment_proof_at), ANSWER_WITHIN_WORKING_DAYS);
      break;
    case "publish":
      key = `publish${side}`;
      break;
    default:
      key = "done";
  }
  return {
    kind: "collab",
    steps,
    money: { key, params },
    dueAt: dueAt ? dueAt.toISOString() : null,
    collabId: c.id,
    cancelled: false,
  };
}
