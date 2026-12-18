/**
 * Which deal rooms an admin may delete from a creator's deals page: rooms that
 * came in by email (no company account on the other side) and never got past
 * negotiation. Agreed, paid and disputed deals are records, and an in-app
 * deal's company has its own copy, so those stay.
 *
 * Pure, so the page that shows the button and the action that deletes agree.
 */
export const ADMIN_DELETABLE_DEAL_STATES = ["new", "negotiating"] as const;

export type AdminDeleteRefusal = "inAppDeal" | "dealSettled";

export function adminDeleteRefusal(room: { company_id: string | null; deal_status: string | null }): AdminDeleteRefusal | null {
  if (room.company_id) return "inAppDeal";
  if (room.deal_status !== null && !(ADMIN_DELETABLE_DEAL_STATES as readonly string[]).includes(room.deal_status)) return "dealSettled";
  return null;
}
