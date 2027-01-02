"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { canClaim } from "@/lib/deals/deal-link";
import { checkDealLink } from "@/lib/deals/deal-link-server";
import { companyDetailsComplete } from "@/lib/onboarding";
import { consumeRateLimit } from "@/lib/rate-limit";
import { log } from "@/lib/log";

export type ClaimState = { errorKey: string | null };

/**
 * "Open this deal in my account" on /deal/<token> (lib/deals/deal-link.ts):
 * moves an email deal room into the signed-in company's account, so the rest
 * of the deal (agreement, platform fee, draft review, proof of payment) runs
 * on Green Light. The room, its messages and its analysis stay as they are;
 * only company_id is set, and 0043's trigger replaces the stored address with
 * the company's name. From then on the creator's replies reach the company in
 * the app, not by email.
 *
 * Every check runs again here, on the server: the token, the room still being
 * an email room, the account being an active company with its details filled
 * in, and its email matching the address the offer came from. The update is a
 * compare-and-set on company_id IS NULL, so two accounts pressing at once
 * cannot both take the room.
 */
export async function claimDealRoom(token: string, _prev: ClaimState, _fd: FormData): Promise<ClaimState> {
  const check = checkDealLink(token);
  if (!check.ok) return { errorKey: check.reason === "expired" ? "dealLink.expired" : "dealLink.invalid" };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/login?next=${encodeURIComponent(`/deal/${token}`)}`);

  const admin = createAdminClient();
  const [{ data: company }, { data: room }] = await Promise.all([
    admin.from("profiles").select("*").eq("id", auth.user.id).maybeSingle(),
    admin.from("deal_chats").select("id, creator_id, company_id, sender_email, deal_status").eq("id", check.chatId).maybeSingle(),
  ]);
  if (!company) return { errorKey: "dealLink.notCompany" };
  if (!room?.creator_id) return { errorKey: "dealLink.unavailable" };

  const verdict = canClaim(room, company);
  if (verdict !== "ok") return { errorKey: `dealLink.verdict.${verdict}` };
  if (!companyDetailsComplete(company)) return { errorKey: "dealLink.detailsFirst" };

  const limit = await consumeRateLimit("collab_write", company.id);
  if (!limit.allowed) return { errorKey: "dealLink.tryLater" };

  const { data: moved, error } = await admin
    .from("deal_chats")
    .update({ company_id: company.id })
    .eq("id", room.id)
    .is("company_id", null)
    .select("id");
  if (error) {
    log.error("deal_link.claim_failed", { chat_id: room.id, error });
    return { errorKey: "dealLink.tryLater" };
  }
  if (!moved?.length) return { errorKey: "dealLink.verdict.taken" };

  log.info("deal_link.claimed", { chat_id: room.id });
  revalidatePath("/inbox");
  redirect(`/inbox/${room.id}`);
}
