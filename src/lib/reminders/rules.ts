/**
 * Follow-up reminders (v0.1.2, owner's release plan, 19 January 2027): "a
 * reminder of the delivery date, the payment date and the offer that is
 * waiting for a reply". Pure, so it is unit-tested directly.
 *
 * Everything is worked out from the deal rows each time (rooms, their last
 * message, collaborations and deliverables); nothing is stored. The same list
 * feeds the dashboard panel and the morning push (pushToday decides which
 * items are worth a push on a given day, so the push does not repeat the same
 * item every morning).
 *
 * Deadlines are the deal contract's (0062, lib/collab/payments.ts): a draft is
 * reviewed within 3 working days or counts as approved, the company pays
 * within 5 working days of the last approval, and the creator confirms a
 * transfer within 3 working days or it counts as received.
 */
import { addWorkingDays, paymentStage, type PaymentRow } from "../collab/payments.ts";
import type { DealStatus, DeliverableStatus } from "../types/database.ts";
import { ANSWER_WITHIN_WORKING_DAYS, PAY_WITHIN_WORKING_DAYS } from "../deals/progress.ts";

export type ReminderKind =
  | "reply_waiting"
  | "draft_review"
  | "draft_due"
  | "fee_due"
  | "payment_due"
  | "confirm_receipt"
  | "publish";

export type Reminder = {
  kind: ReminderKind;
  /** Where the person acts. */
  href: string;
  /** Shown as the item's name: the sender (emailed room), the brief or the deliverable title. */
  label: string;
  /** The deadline, ISO, or null when the item has none. */
  dueAt: string | null;
  /** When the wait started (reply_waiting), ISO. */
  since: string | null;
  overdue: boolean;
};

export type ReminderRoom = {
  id: string;
  creator_id: string | null;
  company_id: string | null;
  sender_email: string;
  deal_status: DealStatus | null;
  /** The newest message in the room, or null. sender_id null = relayed in or written by the platform. */
  last: { sender_id: string | null; created_at: string | null; system?: boolean } | null;
  /** A room linked to a collaboration follows the collaboration's steps instead. */
  hasCollaboration?: boolean;
  /** A no-reply or newsletter sender, or a harmful one: nothing to answer. */
  noReply?: boolean;
};

export type ReminderCollab = PaymentRow & {
  id: string;
  creator_id: string;
  company_id: string;
  label: string;
  deliverables: {
    id: string;
    title: string;
    status: DeliverableStatus;
    due_date: string | null;
    submitted_at: string | null;
    approved_at: string | null;
  }[];
};

const DAY = 86_400_000;
/** An offer counts as waiting once the other side wrote and two days passed without an answer. */
export const REPLY_WAIT_MS = 2 * DAY;
/** A room silent this long is not chased any more. */
const REPLY_STALE_MS = 30 * DAY;
/** A delivery date this close (or passed) is shown. */
const DRAFT_DUE_SOON_MS = 2 * DAY;

const OPEN: (DealStatus | null)[] = [null, "new", "negotiating"];

export function remindersFor(
  viewerId: string,
  rooms: ReminderRoom[],
  collabs: ReminderCollab[],
  now: Date = new Date(),
): Reminder[] {
  const out: Reminder[] = [];
  const t = now.getTime();

  for (const r of rooms) {
    if (r.hasCollaboration || r.noReply || !OPEN.includes(r.deal_status)) continue;
    const mine = r.creator_id === viewerId || r.company_id === viewerId;
    if (!mine || !r.last?.created_at || r.last.system) continue;
    // The last word is someone else's: theirs to answer.
    if (r.last.sender_id === viewerId) continue;
    const at = Date.parse(r.last.created_at);
    if (!Number.isFinite(at) || t - at < REPLY_WAIT_MS || t - at > REPLY_STALE_MS) continue;
    out.push({
      kind: "reply_waiting",
      href: `/inbox/${r.id}`,
      // An in-app room names no address: the other side is a platform account.
      label: r.company_id ? "" : r.sender_email,
      dueAt: null,
      since: new Date(at).toISOString(),
      overdue: false,
    });
  }

  for (const c of collabs) {
    const side = c.creator_id === viewerId ? "creator" : c.company_id === viewerId ? "company" : null;
    if (!side) continue;
    const stage = paymentStage(c, c.deliverables);
    const href = `/collaborations/${c.id}`;
    const push = (kind: ReminderKind, dueAt: Date | null, label = c.label) =>
      out.push({ kind, href, label, dueAt: dueAt ? dueAt.toISOString() : null, since: null, overdue: !!dueAt && dueAt.getTime() < t });

    if (stage === "fee_due" && side === "company") push("fee_due", null);
    if (stage === "working") {
      for (const d of c.deliverables) {
        if (side === "company" && d.status === "submitted" && d.submitted_at) {
          push("draft_review", addWorkingDays(new Date(d.submitted_at), ANSWER_WITHIN_WORKING_DAYS), d.title);
        }
        if (side === "creator" && (d.status === "pending" || d.status === "revision_requested") && d.due_date) {
          // A delivery date is a calendar day: it ends at the end of that day in Cairo (UTC+2).
          const due = new Date(`${d.due_date}T21:59:59.000Z`);
          if (Number.isFinite(due.getTime()) && due.getTime() - t <= DRAFT_DUE_SOON_MS) push("draft_due", due, d.title);
        }
      }
    }
    if (stage === "payment_due" && side === "company") {
      const last = c.deliverables.reduce<string | null>((m, d) => (d.approved_at && (!m || d.approved_at > m) ? d.approved_at : m), null);
      push("payment_due", last ? addWorkingDays(new Date(last), PAY_WITHIN_WORKING_DAYS) : null);
    }
    if (stage === "disputed" && side === "company") push("payment_due", null);
    if (stage === "awaiting_receipt" && side === "creator" && c.payment_proof_at) {
      push("confirm_receipt", addWorkingDays(new Date(c.payment_proof_at), ANSWER_WITHIN_WORKING_DAYS));
    }
    if (stage === "publish" && side === "creator") push("publish", null);
  }

  // Overdue first, then the nearest deadline, then the longest wait.
  return out.sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    if (a.dueAt && b.dueAt) return a.dueAt.localeCompare(b.dueAt);
    if (a.dueAt) return -1;
    if (b.dueAt) return 1;
    return (a.since ?? "").localeCompare(b.since ?? "");
  });
}

/**
 * Whether an item belongs in today's morning push. The panel shows every item
 * every day; the push only names what changed or is close, so the same item
 * does not come back each morning:
 *   - a waiting reply on its second and fifth day of waiting;
 *   - a deadline in the next 24 hours, or one that passed in the last 24;
 *   - a step with no deadline (fee, publish) never pushes: the in-app
 *     notification for that step already went out when it began.
 */
export function pushToday(r: Reminder, now: Date = new Date()): boolean {
  const t = now.getTime();
  if (r.kind === "reply_waiting" && r.since) {
    const days = Math.floor((t - Date.parse(r.since)) / DAY);
    return days === 2 || days === 5;
  }
  if (r.dueAt) {
    const left = Date.parse(r.dueAt) - t;
    return left <= DAY && left > -DAY;
  }
  return false;
}
