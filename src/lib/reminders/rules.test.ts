import { test } from "node:test";
import assert from "node:assert/strict";
import { pushToday, remindersFor, type ReminderCollab, type ReminderRoom } from "./rules.ts";

const ME = "11111111-1111-4111-8111-111111111111";
const THEM = "22222222-2222-4222-8222-222222222222";
const now = new Date("2027-01-19T08:00:00Z"); // Tuesday 10:00 Cairo
const ago = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

const room = (over: Partial<ReminderRoom> = {}): ReminderRoom => ({
  id: "r1",
  creator_id: ME,
  company_id: null,
  sender_email: "brand@example.com",
  deal_status: "new",
  last: { sender_id: null, created_at: ago(50) },
  ...over,
});

test("an offer whose last word is the sponsor's, two days old, is waiting for a reply", () => {
  const r = remindersFor(ME, [room()], [], now);
  assert.equal(r.length, 1);
  assert.equal(r[0].kind, "reply_waiting");
  assert.equal(r[0].href, "/inbox/r1");
  assert.equal(r[0].label, "brand@example.com");
});

test("no reminder when I wrote last, it's too fresh, too old, closed, a no-reply sender, or the platform's summary", () => {
  const cases: Partial<ReminderRoom>[] = [
    { last: { sender_id: ME, created_at: ago(72) } },
    { last: { sender_id: null, created_at: ago(20) } },
    { last: { sender_id: null, created_at: ago(24 * 40) } },
    { deal_status: "agreed" },
    { noReply: true },
    { last: { sender_id: null, created_at: ago(72), system: true } },
    { hasCollaboration: true },
    { creator_id: THEM },
  ];
  for (const c of cases) assert.equal(remindersFor(ME, [room(c)], [], now).length, 0, JSON.stringify(c));
});

test("an in-app room names no address", () => {
  const r = remindersFor(ME, [room({ company_id: THEM, last: { sender_id: THEM, created_at: ago(60) } })], [], now);
  assert.equal(r[0].label, "");
});

const collab = (over: Partial<ReminderCollab> = {}): ReminderCollab => ({
  id: "c1",
  creator_id: ME,
  company_id: THEM,
  label: "Winter launch",
  status: "active",
  fee_paid_at: "2027-01-10T08:00:00Z",
  payment_proof_at: null,
  payment_disputed_at: null,
  payment_received_at: null,
  published_at: null,
  deliverables: [],
  ...over,
});

test("the company sees a draft to review with the deemed-approval deadline", () => {
  const c = collab({
    deliverables: [{ id: "d1", title: "Video", status: "submitted", due_date: null, submitted_at: "2027-01-18T08:00:00Z", approved_at: null }],
  });
  const r = remindersFor(THEM, [], [c], now);
  assert.equal(r[0].kind, "draft_review");
  assert.equal(r[0].label, "Video");
  // Monday + 3 working days = Thursday.
  assert.equal(r[0].dueAt, "2027-01-21T08:00:00.000Z");
  assert.equal(remindersFor(ME, [], [c], now).length, 0);
});

test("the creator sees a delivery date that is close or passed", () => {
  const c = collab({
    deliverables: [
      { id: "d1", title: "Soon", status: "pending", due_date: "2027-01-20", submitted_at: null, approved_at: null },
      { id: "d2", title: "Later", status: "pending", due_date: "2027-02-20", submitted_at: null, approved_at: null },
      { id: "d3", title: "Late", status: "revision_requested", due_date: "2027-01-15", submitted_at: null, approved_at: null },
    ],
  });
  const r = remindersFor(ME, [], [c], now);
  assert.deepEqual(r.map((x) => x.label), ["Late", "Soon"]);
  assert.equal(r[0].overdue, true);
});

test("fee, payment, receipt and publishing each go to the side that acts", () => {
  assert.equal(remindersFor(THEM, [], [collab({ fee_paid_at: null })], now)[0].kind, "fee_due");
  assert.equal(remindersFor(ME, [], [collab({ fee_paid_at: null })], now).length, 0);

  const approved = [{ id: "d1", title: "V", status: "approved" as const, due_date: null, submitted_at: null, approved_at: "2027-01-14T08:00:00Z" }];
  const pay = remindersFor(THEM, [], [collab({ deliverables: approved })], now);
  assert.equal(pay[0].kind, "payment_due");
  assert.equal(pay[0].dueAt, "2027-01-21T08:00:00.000Z");

  const receipt = remindersFor(ME, [], [collab({ deliverables: approved, payment_proof_at: "2027-01-18T08:00:00Z" })], now);
  assert.equal(receipt[0].kind, "confirm_receipt");
  assert.equal(receipt[0].dueAt, "2027-01-21T08:00:00.000Z");

  const publish = remindersFor(ME, [], [collab({ deliverables: approved, payment_proof_at: "x", payment_received_at: "y" })], now);
  assert.equal(publish[0].kind, "publish");
});

test("pushToday: day 2 and day 5 of a wait, and deadlines within a day either side", () => {
  const wait = (h: number) => ({ kind: "reply_waiting" as const, href: "", label: "", dueAt: null, since: ago(h), overdue: false });
  assert.equal(pushToday(wait(49), now), true);
  assert.equal(pushToday(wait(80), now), false);
  assert.equal(pushToday(wait(5 * 24 + 1), now), true);
  const due = (h: number) => ({ kind: "draft_review" as const, href: "", label: "", dueAt: new Date(now.getTime() + h * 3_600_000).toISOString(), since: null, overdue: h < 0 });
  assert.equal(pushToday(due(10), now), true);
  assert.equal(pushToday(due(-10), now), true);
  assert.equal(pushToday(due(40), now), false);
  assert.equal(pushToday(due(-40), now), false);
  assert.equal(pushToday({ kind: "publish", href: "", label: "", dueAt: null, since: null, overdue: false }, now), false);
});
