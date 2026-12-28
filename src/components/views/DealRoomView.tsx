"use client";

import Link from "next/link";
import { useEffect, useState, type ComponentProps } from "react";
import { CompanyIntelligencePanel } from "@/components/deals/CompanyIntelligencePanel";
import { CounterDraft, DealSummaryCard, WhySignalCard } from "@/components/deals/DealSummaryCard";
import { DirectReplyPanel } from "@/components/deals/DirectReplyPanel";
import { HarmWarning } from "@/components/deals/HarmWarning";
import { dealHarm } from "@/lib/deals/harm";
import { unreplyableReason } from "@/lib/email/newsletter-filter";
import { SourceBadge } from "@/components/deals/SourceBadge";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { EscrowPanel } from "@/components/wallet/EscrowPanel";
import { PanelBoundary } from "@/components/ui/PanelBoundary";
import { DealRoom } from "@/app/(app)/inbox/[chatId]/DealRoom";
import { StatusControl } from "@/app/(app)/inbox/[chatId]/StatusControl";
import { useTranslation } from "@/components/LocaleProvider";
import { usd } from "@/lib/collab/display";
import { CREATOR_COMMISSION } from "@/lib/plans";
import { WALLET_PAUSED, creatorNetFromDollars } from "@/lib/wallet/money";
import { DealProgressCard } from "@/components/deals/DealProgressCard";
import type { DealProgress } from "@/lib/deals/progress";
import { DraftReviewPanel } from "@/components/collab/DraftReviewPanel";
import { PriceSteps } from "@/components/analyzer/PriceSteps";
import type { PriceStep } from "@/lib/ai/price-steps";
import type { Collaboration, Deliverable } from "@/lib/types/database";
import type { OwnDomainHistory } from "@/lib/deals/company-intelligence";
import type { DealChat, Message } from "@/lib/deals/queries";

type Tab = "summary" | "chat" | "company";
const TABS: Tab[] = ["summary", "chat", "company"];
const TAB_KEY: Record<Tab, string> = {
  summary: "appShell.room.tabSummary",
  chat: "appShell.room.tabChat",
  company: "appShell.room.tabCompany",
};

/**
 * Deal Chat Room (§6), presentation only. Shared with /preview.
 *
 * Laid out as in the approved demo: from lg the Co-Pilot summary, the
 * counter and the deal's controls sit on the left and the masked chat on the
 * right. On a phone the same parts sit behind Summary / Chat / Company tabs
 * with a sticky button into the chat, so nothing is a long scroll away.
 */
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
  progress = null,
  collaboration = null,
  deliverables = [],
  priceSteps = null,
}: {
  /** "How G got this price" (v0.1.2), creator only; changed = the numbers moved since the offer was priced. */
  priceSteps?: { steps: PriceStep[]; changed: boolean } | null;
  /** The collaboration that opened this room, read under RLS; its drafts are reviewed here (v0.1.2). */
  collaboration?: Collaboration | null;
  deliverables?: Deliverable[];
  /** The progress line and money status, built on the server (v0.1.1). Null: not shown (preview). */
  progress?: DealProgress | null;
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
  const [tab, setTab] = useState<Tab>("summary");
  const isCreator = chat.creator_id === currentUserId;
  // An emailed offer from a no-reply or newsletter address: nothing can be sent back.
  const replyOff = !chat.company_id && isCreator ? unreplyableReason(chat.sender_email) : null;
  const recommended = chat.recommended_price_usd === null ? null : Number(chat.recommended_price_usd);
  // A harmful sender gets a warning on every tab, and no price to negotiate with.
  const harm = dealHarm(chat);
  const harmful = harm?.level === "harmful";
  // In-app deals carry the creator's fee (billed by Green Light while the
  // wallet is paused, lib/wallet/money.ts): show what they keep before they
  // mark the deal agreed (v0.0.1). Emailed offers are left out (showEscrow).
  const net = isCreator && chat.company_id ? creatorNetFromDollars(chat.offered_amount) : null;
  const agreeNet = net
    ? { amount: usd(net.amountCents / 100), net: usd(net.netCents / 100), fee: CREATOR_COMMISSION }
    : null;

  // The counter puts its price in the reply box, so on a phone show the chat.
  useEffect(() => {
    function onCompose(event: Event) {
      if ((event as CustomEvent<{ chatId?: string }>).detail?.chatId === chatId) setTab("chat");
    }
    window.addEventListener("gl:compose", onCompose);
    return () => window.removeEventListener("gl:compose", onCompose);
  }, [chatId]);

  /** Hidden on a phone unless its tab is chosen; always shown from lg. */
  const pane = (which: Tab) => (tab === which ? "" : "max-lg:hidden");

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Link href={`${basePath}/inbox`} className="text-sm font-medium text-fg-muted transition hover:text-fg">
          {t("inbox.backToInbox")}
        </Link>
        <SourceBadge companyId={chat.company_id} />
      </div>

      <HarmWarning harm={harm} />

      {progress ? <DealProgressCard progress={progress} basePath={basePath} /> : null}

      <div className="app-seg mb-4" role="tablist" aria-label={t("inbox.deal")}>
        {TABS.map((which) => (
          <button
            key={which}
            type="button"
            role="tab"
            aria-selected={tab === which}
            aria-controls={`deal-pane-${which}`}
            onClick={() => setTab(which)}
          >
            {t(TAB_KEY[which])}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr] lg:items-start">
        <div className="min-w-0 space-y-4">
          <div id="deal-pane-summary" className={`space-y-4 ${pane("summary")}`}>
            <DealSummaryCard chat={chat} harmful={harmful} />

            {priceSteps && isCreator && !harmful ? <PriceSteps steps={priceSteps.steps} changed={priceSteps.changed} /> : null}

            <WhySignalCard chat={chat} />

            <StatusControl
              chatId={chatId}
              current={chat.deal_status ?? "new"}
              isAdmin={isAdmin}
              demo={demo}
              agreeNet={agreeNet}
            />

            {collaboration && !demo ? (
              <DraftReviewPanel
                side={collaboration.creator_id === currentUserId ? "creator" : role === "company" ? "company" : null}
                collaboration={collaboration}
                deliverables={deliverables}
              />
            ) : null}

            {/* While the wallet is paused its panel only repeats the money line
                the progress card above already shows (v0.1.1). */}
            {showEscrow && !demo && !(WALLET_PAUSED && progress) ? (
              <EscrowPanel
                chatId={chatId}
                role={role}
                dealStatus={chat.deal_status}
                escrow={escrow}
                availableCents={role === "company" ? availableCents : null}
                suggestedAmount={chat.offered_amount === null ? null : Number(chat.offered_amount)}
              />
            ) : null}

            {directReplyBody && !replyOff && !harmful ? (
              <DirectReplyPanel
                chatId={chatId}
                senderEmail={chat.sender_email}
                initialBody={directReplyBody}
                demo={demo}
              />
            ) : null}
          </div>

          <div id="deal-pane-company" className={`space-y-4 ${pane("company")}`}>
            <PanelBoundary fallback={<GlassPanel className="p-5"><p className="text-xs text-fg-muted">{t("inbox.panelUnavailable")}</p></GlassPanel>}>
              <CompanyIntelligencePanel chat={chat} domainHistory={domainHistory} demo={demo} />
            </PanelBoundary>

            <GlassPanel className="p-5">
              <h2 className="text-base font-semibold text-fg">{t("inbox.whyCantShare")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t("inbox.whyCantShareBody")}</p>
            </GlassPanel>
          </div>
        </div>

        <div id="deal-pane-chat" className={`min-w-0 lg:sticky lg:top-4 ${pane("chat")}`}>
          <DealRoom
            chatId={chatId}
            initialMessages={messages}
            currentUserId={currentUserId}
            isCreator={isCreator}
            replyOff={replyOff !== null}
            demo={demo}
            sender={chat.sender_email}
            footer={
              isCreator && recommended !== null && recommended > 0 && !replyOff && !harmful ? (
                <CounterDraft chatId={chatId} recommended={recommended} />
              ) : isCreator && harmful ? (
                <p className="text-[13px] leading-relaxed text-fg-muted">{t("appShell.harm.negotiationOff")}</p>
              ) : null
            }
          />
        </div>
      </div>

      {tab !== "chat" ? (
        <div className="app-stick lg:hidden">
          <button
            type="button"
            onClick={() => {
              setTab("chat");
              window.scrollTo({ top: 0 });
            }}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-forest text-[15px] font-semibold text-white shadow-lg dark:bg-brand-green dark:text-ink"
          >
            {t("appShell.room.openChat")}
          </button>
        </div>
      ) : null}
    </>
  );
}
