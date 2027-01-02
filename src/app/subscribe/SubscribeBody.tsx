"use client";

import Link from "next/link";
import { useTranslation } from "@/components/LocaleProvider";
import { DISCORD_INVITE_URL, WHATSAPP_URL } from "@/lib/constants/contact";
import { FREE_EMAIL_OFFERS_PER_DAY, FREE_MANUAL_ANALYSES_PER_DAY, type PaidToolPath } from "@/lib/billing/free-tier";

const TOOL_KEYS = ["freeTier.toolGRoom", "freeTier.toolContentPlan", "freeTier.toolIdeas", "freeTier.toolMyStyle"];
const FREE_KEYS = ["freeTier.freeItemAnalyzer", "freeTier.freeItemInbox", "freeTier.freeItemReplies", "freeTier.freeItemMediaKit", "freeTier.freeItemDeals"];

/** The text of /subscribe: which tool needs the subscription, what it adds, what stays free. */
export function SubscribeBody({
  tool,
  priceUsd,
  endedAt,
  active,
}: {
  tool: PaidToolPath | null;
  priceUsd: number;
  endedAt: string | null;
  /** An approved account: it can go back to the (free) dashboard. */
  active: boolean;
}) {
  const { t, locale } = useTranslation();
  const date = endedAt ? new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(endedAt)) : null;
  const link = "inline-flex h-10 items-center rounded-chip px-4 text-sm font-semibold";
  const limits = { manual: FREE_MANUAL_ANALYSES_PER_DAY, email: FREE_EMAIL_OFFERS_PER_DAY };
  return (
    <>
      <h1 className="text-2xl font-bold text-fg">
        {tool ? t("freeTier.lockedTitle", { tool: t(`freeTier.toolName.${tool}`) }) : t("freeTier.lockedTitleGeneric")}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-fg-muted">{t("freeTier.lockedBody")}</p>
      {date ? <p className="mt-3 text-sm text-fg-muted">{t("subscribe.endedOn", { date })}</p> : null}

      <div className="mt-5 rounded-control border border-brand-green/30 bg-brand-green/5 p-4">
        <p className="flex items-baseline justify-between gap-2 text-sm font-semibold text-fg">
          <span>{t("freeTier.toolsTitle")}</span>
          <span>{t("freeTier.toolsPrice", { price: `$${priceUsd}` })}</span>
        </p>
        <ul className="mt-2 space-y-1 text-sm text-fg-muted">
          {TOOL_KEYS.map((k) => (
            <li key={k} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-green" aria-hidden />
              <span>{t(k)}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 text-sm font-semibold text-fg">{t("freeTier.freeTitle")}</p>
      <ul className="mt-2 space-y-1 text-sm text-fg-muted">
        {FREE_KEYS.map((k) => (
          <li key={k} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-fg/30" aria-hidden />
            <span>{t(k, limits)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-wrap gap-2">
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={`${link} bg-brand-green text-ink`}>
          {t("subscribe.contact")} · WhatsApp
        </a>
        <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={`${link} border border-line text-fg`}>
          Discord
        </a>
        {active ? (
          <Link href="/dashboard" className={`${link} border border-line text-fg`}>
            {t("freeTier.backToDashboard")}
          </Link>
        ) : null}
      </div>
      <form action="/auth/signout" method="post" className="mt-6">
        <button type="submit" className="text-xs text-fg-muted underline underline-offset-4 hover:text-fg/70">
          {t("subscribe.signOut")}
        </button>
      </form>
    </>
  );
}
