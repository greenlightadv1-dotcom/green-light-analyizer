import { test } from "node:test";
import assert from "node:assert/strict";
import { dealProgress, type ProgressCollab } from "./progress.ts";

const states = (p: { steps: { state: string }[] }) => p.steps.map((s) => s.state).join(",");

test("an emailed offer follows the room's status and says the sponsor pays directly", () => {
  const open = dealProgress({ dealStatus: "new", inApp: false, viewer: "creator", collaboration: null, deliverables: [] });
  assert.equal(open.kind, "email");
  assert.equal(states(open), "current,todo,todo,todo");
  assert.equal(open.money.key, "emailOpen");

  const agreed = dealProgress({ dealStatus: "agreed", inApp: false, viewer: "creator", collaboration: null, deliverables: [] });
  assert.equal(states(agreed), "done,done,current,todo");
  assert.equal(agreed.money.key, "emailAgreed");

  const paid = dealProgress({ dealStatus: "paid", inApp: false, viewer: "creator", collaboration: null, deliverables: [] });
  assert.equal(states(paid), "done,done,done,done");
  assert.equal(paid.money.key, "paid");

  const disputed = dealProgress({ dealStatus: "disputed", inApp: false, viewer: "creator", collaboration: null, deliverables: [] });
  assert.equal(states(disputed), "done,done,problem,todo");
  assert.equal(disputed.money.key, "disputed");
});

test("a Discover offer uses the side's own money line", () => {
  assert.equal(dealProgress({ dealStatus: "negotiating", inApp: true, viewer: "company", collaboration: null, deliverables: [] }).money.key, "inappCompany");
  assert.equal(dealProgress({ dealStatus: "negotiating", inApp: true, viewer: "creator", collaboration: null, deliverables: [] }).money.key, "inappCreator");
  assert.equal(dealProgress({ dealStatus: "negotiating", inApp: true, viewer: "admin", collaboration: null, deliverables: [] }).money.key, "inappOther");
});

const collab = (over: Partial<ProgressCollab> = {}): ProgressCollab => ({
  id: "c1",
  status: "active",
  fee_paid_at: null,
  payment_proof_at: null,
  payment_disputed_at: null,
  payment_received_at: null,
  published_at: null,
  agreed_amount_usd: 1000,
  fee_company_bps: 400,
  fee_creator_bps: 300,
  ...over,
});

test("a collaboration room follows the contract's money steps", () => {
  const fee = dealProgress({ dealStatus: "agreed", inApp: true, viewer: "company", collaboration: collab(), deliverables: [] });
  assert.equal(fee.kind, "collab");
  assert.equal(states(fee), "done,current,todo,todo,todo,todo");
  assert.equal(fee.money.key, "feeCompany");
  assert.equal(fee.money.params?.fee, "$70");
  assert.equal(fee.money.params?.net, "$970");
  assert.equal(fee.money.params?.pct, "7%");
  assert.equal(fee.collabId, "c1");
});

test("a submitted draft gives both sides the 3-working-day review deadline", () => {
  const p = dealProgress({
    dealStatus: "agreed",
    inApp: true,
    viewer: "creator",
    collaboration: collab({ fee_paid_at: "2027-01-10T08:00:00Z" }),
    // Sunday 10 January 2027, 10:00 Cairo
    deliverables: [{ status: "submitted", submitted_at: "2027-01-10T08:00:00Z", approved_at: null }],
  });
  assert.equal(p.money.key, "reviewCreator");
  // Three working days after Sunday: Mon, Tue, Wed.
  assert.equal(p.dueAt, "2027-01-13T08:00:00.000Z");
});

test("approved drafts move to payment with the 5-working-day pay-by date", () => {
  const p = dealProgress({
    dealStatus: "agreed",
    inApp: true,
    viewer: "company",
    collaboration: collab({ fee_paid_at: "2027-01-05T08:00:00Z" }),
    // Thursday 7 January 2027: Fri and Sat are skipped.
    deliverables: [{ status: "approved", submitted_at: "2027-01-06T08:00:00Z", approved_at: "2027-01-07T08:00:00Z" }],
  });
  assert.equal(states(p), "done,done,done,current,todo,todo");
  assert.equal(p.money.key, "payCompany");
  assert.equal(p.dueAt, "2027-01-14T08:00:00.000Z");
});

test("a disputed transfer marks the pay step as a problem", () => {
  const p = dealProgress({
    dealStatus: "disputed",
    inApp: true,
    viewer: "creator",
    collaboration: collab({ fee_paid_at: "x", payment_proof_at: "2027-01-08T08:00:00Z", payment_disputed_at: "2027-01-09T08:00:00Z" }),
    deliverables: [{ status: "approved", submitted_at: null, approved_at: "2027-01-07T08:00:00Z" }],
  });
  assert.equal(states(p), "done,done,done,problem,todo,todo");
  assert.equal(p.money.key, "disputedCollabCreator");
});

test("proof recorded: the creator confirms by the deadline; published is done", () => {
  const p = dealProgress({
    dealStatus: "agreed",
    inApp: true,
    viewer: "creator",
    collaboration: collab({ fee_paid_at: "x", payment_proof_at: "2027-01-10T08:00:00Z", payment_amount_usd: 970 }),
    deliverables: [{ status: "approved", submitted_at: null, approved_at: "2027-01-07T08:00:00Z" }],
  });
  assert.equal(p.money.key, "confirmCreator");
  assert.equal(p.money.params?.paid, "$970");
  assert.equal(p.dueAt, "2027-01-13T08:00:00.000Z");

  const done = dealProgress({
    dealStatus: "paid",
    inApp: true,
    viewer: "creator",
    collaboration: collab({ fee_paid_at: "x", payment_received_at: "y", published_at: "z" }),
    deliverables: [],
  });
  assert.equal(states(done), "done,done,done,done,done,done");
  assert.equal(done.money.key, "done");
});

test("a cancelled collaboration shows no steps", () => {
  const p = dealProgress({ dealStatus: "negotiating", inApp: true, viewer: "creator", collaboration: collab({ status: "cancelled" }), deliverables: [] });
  assert.equal(p.cancelled, true);
  assert.equal(p.steps.length, 0);
  assert.equal(p.money.key, "cancelled");
});
