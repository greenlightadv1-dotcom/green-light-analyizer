import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DealRoomView } from "@/components/views/DealRoomView";
import { requireProfile } from "@/lib/auth";
import { getOwnHistoryWithDomain } from "@/lib/deals/company-intelligence";
import { getDealChat, listMessages } from "@/lib/deals/queries";
import { buildOfferContextBlock } from "@/lib/deals/reply-template";
import { buildVerificationReply } from "@/lib/deals/verification-reply";
import { normalizeSecurityCheck } from "@/lib/deals/intel-shape";
import { planNegotiation } from "@/lib/deals/negotiation-context";
import { markChatRead } from "@/lib/notifications/badges";
import { unreplyableReason } from "@/lib/email/newsletter-filter";
import { getEscrowForDeal, getWallet } from "@/lib/wallet/queries";

export const metadata: Metadata = { title: "Deal room" };
/**
 * Server actions run inside this route segment's function, and the ones
 * reachable from this page call the model (src/lib/ai/chat.ts), which budgets
 * up to 50s across its attempts. Without this the segment runs on Vercel's
 * default timeout — well under that — so the platform killed the request
 * before the AI budget was anywhere near spent, and the creator got a dead
 * page rather than the rule-based fallback. 60s is the Hobby ceiling.
 */
export const maxDuration = 60;


/**
 * Deal Chat Room — CLAUDE.md §6.
 *
 * Messages arrive here already masked: the server strips contact details
 * before the row is written (see actions.ts), so nothing rendered on this page
 * can contain a phone number or an external handle even if a sender tried.
 */
export default async function DealRoomPage({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = await params;

  const [profile, chat] = await Promise.all([
    requireProfile(),
    getDealChat(chatId),
  ]);

  // Null means either "no such room" or "not yours" — RLS does not distinguish,
  // and neither should the response.
  if (!chat) notFound();

  // Company & Domain Intelligence (§3): only meaningful for an external
  // sender — an in-app deal's company_id is already a real platform account.
  // Opening the room reads it: its unread-message light goes out.
  const [messages, domainHistory] = await Promise.all([
    listMessages(chatId),
    chat.company_id ? Promise.resolve(null) : getOwnHistoryWithDomain(chat.sender_email, chatId),
    markChatRead(profile.id, chatId),
  ]);

  // The one-click Direct Reply is composed here, from the deal's own columns,
  // rather than in the browser: the figures in it are the platform's finding
  // about this deal, and a client-built body would be whatever the page was
  // handed. Only offered to the creator on an emailed offer — a company party
  // is already reading the thread in-app, so there is nothing to relay.
  //
  // The body follows the negotiation stage (lib/deals/negotiation.ts): a first
  // reply explores scope and budget instead of naming a rate, and the figure
  // in the summary line is the one the reply itself states, if any.
  let directReplyBody: string | null = null;
  if (!chat.company_id && chat.creator_id === profile.id && !unreplyableReason(chat.sender_email)) {
    const plan = await planNegotiation({ chat, profile, messages, privateMinimumUsd: null });
    const statesFigure = plan.analysis.stage === "counter" || plan.analysis.stage === "hold";
    // A sender the verdict could not place gets a request for proof instead of
    // a rate, but only on the first exchange: once they have answered, the
    // ordinary staged reply takes over.
    const verdict = normalizeSecurityCheck(chat.security_check)?.sponsorVerdict;
    const firstOffer = messages.find((m) => m.sender_id !== profile.id);
    if (verdict?.verdict === "needs_verification" && plan.analysis.stage === "discovery") {
      directReplyBody = buildVerificationReply({
        creatorName: profile.full_name,
        claimedBrand: null,
        offerText: firstOffer?.message_text ?? "",
      });
    } else directReplyBody = `${buildOfferContextBlock({
      creatorName: profile.full_name,
      offeredAmountUsd: plan.analysis.sponsorOfferUsd,
      recommendedPriceUsd: statesFigure ? plan.analysis.targetUsd : null,
      sponsorshipType: chat.sponsorship_type,
      dealStatus: chat.deal_status,
    })}\n\n${plan.template}`;
  }

  // Payment protection exists only for in-app deals (a company account is party).
  const escrow = chat.company_id ? await getEscrowForDeal(chatId) : null;
  const wallet = chat.company_id && profile.role === "company" ? await getWallet(profile.id) : null;

  return (
    <DealRoomView
      showEscrow={!!chat.company_id}
      escrow={escrow}
      role={profile.role}
      availableCents={wallet?.available_cents ?? 0}
      chat={chat}
      chatId={chatId}
      messages={messages}
      currentUserId={profile.id}
      isAdmin={profile.role === "admin"}
      domainHistory={domainHistory}
      directReplyBody={directReplyBody}
    />
  );
}
