import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DealRoomView } from "@/components/views/DealRoomView";
import { buildDirectReply } from "@/lib/deals/reply-template";
import { mockChats, mockMessages, mockProfile } from "@/lib/preview/mock";
import { dealProgress } from "@/lib/deals/progress";
import { priceSteps } from "@/lib/ai/price-steps";

export const metadata: Metadata = { title: "Deal room · Preview" };

export default async function PreviewDealRoom({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = await params;
  const chat = mockChats.find((c) => c.id === chatId);
  if (!chat) notFound();

  // Only the first room has a scripted conversation; the rest render empty,
  // which is itself a state worth seeing.
  const messages = mockMessages.filter((m) => m.chat_id === chatId);

  // A plausible "your history with this domain" for the preview, so the
  // Company & Domain Intelligence panel shows a real-looking state rather
  // than always the empty one — not computed for in-app deals (company_id set).
  const domainHistory =
    !chat.company_id && chat.security_check
      ? {
          domain: chat.security_check.domain,
          isFreeEmail: false,
          dealCount: 1,
          agreedOrPaidCount: chat.deal_status === "agreed" || chat.deal_status === "paid" ? 1 : 0,
          disputedCount: 0,
          lastDealAt: chat.created_at,
        }
      : null;

  return (
    <DealRoomView
      priceSteps={
        chat.recommended_price_usd
          ? {
              steps: priceSteps({
                platform: "youtube",
                avg_views: 18_400,
                views_source: "synced",
                followers: 120_000,
                avg_ccv: null,
                engagement_rate: 6.2,
                content_category: "tech",
                content_language: "ar",
                declared_top_countries: [{ country: "EG", pct: 60 }, { country: "SA", pct: 40 }],
                verified_top_countries: null,
                audience_verified: false,
                sponsorship_type: chat.sponsorship_type ?? "integration",
                target_countries: chat.target_countries ?? null,
                offer_text: "",
              }),
              changed: true,
            }
          : null
      }
      progress={dealProgress({ dealStatus: chat.deal_status, inApp: !!chat.company_id, viewer: "creator", collaboration: null, deliverables: [] })}
      chat={chat}
      chatId={chatId}
      messages={messages}
      currentUserId={mockProfile.id}
      domainHistory={domainHistory}
      directReplyBody={
        chat.company_id
          ? null
          : buildDirectReply({
              creatorName: mockProfile.full_name,
              offeredAmountUsd: chat.offered_amount,
              recommendedPriceUsd: chat.recommended_price_usd,
              sponsorshipType: chat.sponsorship_type,
              dealStatus: chat.deal_status,
            })
      }
      demo
      basePath="/preview"
    />
  );
}
