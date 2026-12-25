"use server";

import { redirect } from "next/navigation";
import { readStopToken } from "@/lib/invites/tokens";
import { inviteKey, recordInviteOptOut } from "@/lib/invites/server";

/**
 * "Stop invitations to this address", pressed on /invite/stop. The token in the
 * email's link is the only thing that can name an address here, and it can't
 * be forged (rules.ts), so no rate limit is needed: the worst a replay does is
 * write the same row again.
 */
export async function stopInvitations(formData: FormData): Promise<void> {
  const k = inviteKey();
  const hash = k ? readStopToken(formData.get("t"), k) : null;
  if (!hash) redirect("/invite/stop?state=invalid");
  const ok = await recordInviteOptOut(hash);
  redirect(ok ? "/invite/stop?state=done" : "/invite/stop?state=failed");
}
