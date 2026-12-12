"use client";

import Link from "next/link";
import { RiskBadge } from "@/components/deals/RiskBadge";
import { StatusBadge } from "@/components/deals/StatusBadge";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import type { DealChatListItem } from "@/lib/deals/queries";
import { logoTile } from "@/lib/ui/logo-tile";
import type { AiEvaluation } from "@/lib/types/database";

const SIG: Record<AiEvaluation, string> = { green: "g", yellow: "y", red: "r" };
const SIG_LABEL: Record<AiEvaluation, string> = { green: "badges.greenLight", yellow: "badges.proceedWithCare", red: "badges.highRisk" };

/**
 * Recent deals on a dashboard, laid out as in the approved demo: a coloured
 * letter tile for the company, who or what and a small line under it, then
 * the amount and the badges on the end. `title` decides what names a row:
 * the sender for a creator, the deliverable for a company.
 */
export function DealList({
  chats,
  total,
  title,
  basePath = "",
}: {
  chats: DealChatListItem[];
  total: number;
  title: (chat: DealChatListItem) => { text: string; ltr?: boolean; sub?: string };
  basePath?: string;
}) {
  const { t } = useTranslation();
  return (
    <GlassPanel className="p-4 sm:p-[22px]">
      <div className="mb-2 flex items-center justify-between gap-3 px-1">
        <h2 className="text-xl font-bold text-fg">{t("appShell.recentDeals")}</h2>
        <Link href={`${basePath}/inbox`} className="rounded-full px-2 py-1 text-sm font-semibold text-accent hover:underline focus-visible:focus-ring">
          {t("appShell.viewAll", { count: total })}
        </Link>
      </div>
      <ul className="app-deal-list">
        {chats.map((chat) => {
          const label = title(chat);
          const tile = logoTile(chat.sender_email);
          return (
            <li key={chat.id}>
              <Link href={`${basePath}/inbox/${chat.id}`} className="app-deal">
                <span className="app-logo-tile" style={{ background: tile.bg, color: tile.fg }} aria-hidden="true">
                  {tile.letter}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-fg">
                    {/* An address stays left-to-right but sits on the reading side in Arabic. */}
                    <span dir={label.ltr ? "ltr" : undefined}>{label.text}</span>
                  </span>
                  {label.sub ? <span className="mt-0.5 block truncate text-[13px] text-fg-muted">{label.sub}</span> : null}
                </span>
                <span className="flex flex-col items-end text-end">
                  <span className="text-[15px] font-bold text-fg tabular-nums">
                    {chat.offered_amount === null ? "—" : `$${Number(chat.offered_amount).toLocaleString("en-US")}`}
                  </span>
                  {chat.recommended_price_usd !== null ? (
                    <span className="text-[12.5px] text-fg-muted tabular-nums">
                      {t("appShell.room.fair")}{" "}
                      <bdi dir="ltr">${Number(chat.recommended_price_usd).toLocaleString("en-US")}</bdi>
                    </span>
                  ) : null}
                </span>
                <span className="app-deal-tags flex flex-col items-end gap-1">
                  {chat.ai_evaluation ? (
                    <span className={`app-sig ${SIG[chat.ai_evaluation]}`}>
                      <span className="dot" aria-hidden="true" />
                      {t(SIG_LABEL[chat.ai_evaluation])}
                    </span>
                  ) : (
                    <RiskBadge risk={null} />
                  )}
                  <StatusBadge status={chat.deal_status} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </GlassPanel>
  );
}
