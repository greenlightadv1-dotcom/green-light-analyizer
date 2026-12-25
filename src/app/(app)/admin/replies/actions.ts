"use server";

import { requireRole } from "@/lib/auth";
import { loadInvitePreview, type InvitePreview } from "@/lib/invites/tracking";

/** The invite as it was sent, read from Resend for the preview. Admin only. */
export async function showInvitePreview(inviteId: number): Promise<InvitePreview> {
  await requireRole("admin");
  return loadInvitePreview(Number(inviteId));
}
