"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { CompanyIntelligencePanel } from "@/components/deals/CompanyIntelligencePanel";
import { DirectReplyPanel } from "@/components/deals/DirectReplyPanel";
import { unreplyableReason } from "@/lib/email/newsletter-filter";
import { OfferGauge } from "@/components/deals/OfferGauge";
import { RiskBadge } from "@/components/deals/RiskBadge";
import { SourceBadge } from "@/components/deals/SourceBadge";
import { StatusBadge } from "@/components/deals/StatusBadge";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { EscrowPanel } from "@/components/wallet/EscrowPanel";
import { PanelBoundary } from "@/components/ui/PanelBoundary";
import { DealRoom } from "@/app/(app)/inbox/[chatId]/DealRoom";
import { StatusControl } from "@/app/(app)/inbox/[chatId]/StatusControl";
import { useTranslation } from "@/components/LocaleProvider";
import type { OwnDomainHistory } from "@/lib/deals/company-intelligence";
import type { DealChat, Message } from "@/lib/deals/queries";

/** Deal Chat Room (§6), presentation only. Shared with /preview. */
export function DealRoomView({
  chat,
  chatId,
  messages,
  currentUserId,
  isAdmin = false,
  domainHistory = null,
  directReplyBody = null,
  demo = false,
  basePath = "",
  showEscrow = false,
  escrow = null,
  role = "creator",
  availableCents = 0,
}: {
  /** In-app deal: show payment protection (0050). Off for emailed offers and the preview. */
  showEscrow?: boolean;
  escrow?: ComponentProps<typeof EscrowPanel>["escrow"];
  role?: "creator" | "company" | "admin";
  availableCents?: number;
  chat: DealChat;
  chatId: string;
  messages: Message[];
  currentUserId: string;
  /** The viewer is an admin: offers the 'paid' step of escrow reconciliation. */
  isAdmin?: boolean;
  /** Null for in-app deals (company_id set) — not computed for those. */
  domainHistory?: OwnDomainHistory | null;
  /**
   * Pre-composed one-click reply, built server-side from the deal row. Null
   * for anyone who is not the creator on an emailed offer — a company party
   * has no relay to send through, and nobody else is a party at all.
   */
  directReplyBody?: string | null;
  /** Preview mode: the composer echoes locally instead of calling the server. */
  demo?: boolean;
  /** Link prefix. The UI preview passes "/preview" to stay inside itself. */
  basePath?: string;
}) {
  const { t } = useTranslation();
  // An emailed offer from a no-reply or newsletter address: nothing can be sent back.
  const replyOff = !chat.company_id && chat.creator_id === currentUserId ? unreplyableReason(chat.sender_email) : null;

  return (
    <>
      <div className="mb-1">
        <Link
          href={`${basePath}/inbox`}
          className="text-xs text-fg-muted transition hover:text-fg/70"
        >
          {t("inbox.backToInbox")}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SectionHeader
          title={chat.sender_email}
          compact
          description={t("inbox.contactStrippedNote")}
        />
      </div>
      <div className="-mt-4 mb-4">
        <SourceBadge companyId={chat.company_id} />
      </div>

      {/* On phones the deal summary comes first, so the offer, the Co-Pilot
          rating and the status are visible without scrolling past the chat.
          From lg the chat spans the left two columns and the panels stack on
          the right, as before. */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="order-2 min-w-0 lg:order-none lg:col-span-2 lg:row-span-2">
          <DealRoom
            chatId={chatId}
            initialMessages={messages}
            currentUserId={currentUserId}
            isCreator={chat.creator_id === currentUserId}
            replyOff={replyOff !== null}
            demo={demo}
          />
        </div>

        <GlassPanel className="order-1 h-fit p-5 lg:order-none lg:col-start-3">
            <h2 className="text-base font-semibold text-fg">{t("inbox.deal")}</h2>
            <dl className="mt-4 space-y-3.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs text-fg-muted">{t("inbox.offer")}</dt>
                <dd className="font-semibold text-fg tabular-nums">
                  {chat.offered_amount === null
                    ? "—"
                    : `$${Number(chat.offered_amount).toLocaleString("en-US")}`}
                </dd>
              </div>
              {/*
                The Co-Pilot's own number, sitting directly under the sponsor's
                so the two are read together — the comparison is the single most
                actionable fact in the room. Deliberately styled identically to
                the offer rather than in the accent green: the risk badge below
                already carries that signal, and DESIGN.md's One Voice Rule
                keeps green meaning one thing per screen. Null on deals created
                before migration 0018, which render without this row rather than
                showing a fabricated figure.
              */}
              {chat.recommended_price_usd !== null ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-xs text-fg-muted">{t("inbox.recommended")}</dt>
                  <dd className="font-semibold text-fg tabular-nums">
                    ${Number(chat.recommended_price_usd).toLocaleString("en-US")}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs text-fg-muted">{t("inbox.deliverable")}</dt>
                <dd className="text-fg capitalize">
                  {chat.sponsorship_type ? t(`authPages.offer.types.${chat.sponsorship_type}`) : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs text-fg-muted">{t("inbox.targetingLabel")}</dt>
                <dd className="text-fg">
                  {chat.target_countries?.join(", ") || "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs text-fg-muted">{t("inbox.coPilot")}</dt>
                <dd>
                  <RiskBadge risk={chat.ai_evaluation} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs text-fg-muted">{t("inbox.status")}</dt>
                <dd>
                  <StatusBadge status={chat.deal_status} />
                </dd>
              </div>
            </dl>
            <OfferGauge
              offered={chat.offered_amount === null ? null : Number(chat.offered_amount)}
              recommended={chat.recommended_price_usd === null ? null : Number(chat.recommended_price_usd)}
            />
        </GlassPanel>

        <div className="order-3 space-y-4 lg:order-none lg:col-start-3">
          <StatusControl
            chatId={chatId}
            current={chat.deal_status ?? "new"}
            isAdmin={isAdmin}
            demo={demo}
          />

          {showEscrow && !demo ? (
            <EscrowPanel
              chatId={chatId}
              role={role}
              dealStatus={chat.deal_status}
              escrow={escrow}
              availableCents={role === "company" ? availableCents : null}
              suggestedAmount={chat.offered_amount === null ? null : Number(chat.offered_amount)}
            />
          ) : null}

          <PanelBoundary fallback={<GlassPanel className="p-5"><p className="text-xs text-fg-muted">{t("inbox.panelUnavailable")}</p></GlassPanel>}>
            <CompanyIntelligencePanel chat={chat} domainHistory={domainHistory} demo={demo} />
          </PanelBoundary>

          {directReplyBody && !replyOff ? (
            <DirectReplyPanel
              chatId={chatId}
              senderEmail={chat.sender_email}
              initialBody={directReplyBody}
              demo={demo}
            />
          ) : null}

          <GlassPanel className="p-5">
            <h2 className="text-base font-semibold text-fg">
              {t("inbox.whyCantShare")}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-fg-muted">
              {t("inbox.whyCantShareBody")}
            </p>
          </GlassPanel>
        </div>
      </div>
    </>
  );
}
