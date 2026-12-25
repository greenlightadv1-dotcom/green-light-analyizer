"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { getBrief } from "@/lib/collab/queries";
import { consumeRateLimit } from "@/lib/rate-limit";
import { OK, fail, type ActionResult } from "@/lib/ui/action-result";
import { cleanDestination } from "./report";
import { appHost, saveDestination } from "./server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Set where a campaign's tracking links lead (0059). Only the company that
 * owns the brief: the brief is read with the caller's own client (RLS), then
 * its owner is compared with the session's profile id.
 */
export async function saveCampaignDestination(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const profile = await requireRole("company");
  if (!(await consumeRateLimit("collab_write", profile.id)).allowed) return fail("collab.errors.rate_limited");

  const briefId = String(fd.get("brief_id") ?? "");
  if (!UUID.test(briefId)) return fail("ui.errors.generic");
  const brief = await getBrief(briefId);
  if (!brief || brief.company_id !== profile.id) return fail("ui.errors.generic");

  const destination = cleanDestination(fd.get("destination"), appHost());
  if (!destination) return fail("campaign.errors.destination");

  const saved = await saveDestination(brief.id, destination, profile.id);
  if (saved === "unavailable") return fail("campaign.errors.notSwitchedOn");
  if (saved === "error") return fail("ui.errors.generic");

  revalidatePath(`/briefs/${brief.id}/report`);
  revalidatePath("/collaborations");
  return OK;
}
