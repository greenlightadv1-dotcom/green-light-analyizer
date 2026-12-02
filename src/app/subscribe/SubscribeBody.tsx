"use client";

import { useTranslation } from "@/components/LocaleProvider";
import { DISCORD_INVITE_URL, WHATSAPP_URL } from "@/lib/constants/contact";

/** The text of /subscribe: why the tools are locked and how to activate. */
export function SubscribeBody({ endedAt }: { endedAt: string | null }) {
  const { t, locale } = useTranslation();
  const date = endedAt ? new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(endedAt)) : null;
  const link = "inline-flex h-10 items-center rounded-chip px-4 text-sm font-semibold";
  return (
    <>
      <h1 className="text-2xl font-bold text-fg">{t("subscribe.title")}</h1>
      <p className="mt-3 text-sm leading-relaxed text-fg-muted">{t("subscribe.body")}</p>
      {date ? <p className="mt-3 text-sm text-fg-muted">{t("subscribe.endedOn", { date })}</p> : null}
      <div className="mt-6 flex flex-wrap gap-2">
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={`${link} bg-brand-green text-ink`}>
          {t("subscribe.contact")} · WhatsApp
        </a>
        <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className={`${link} border border-line text-fg`}>
          Discord
        </a>
      </div>
      <form action="/auth/signout" method="post" className="mt-6">
        <button type="submit" className="text-xs text-fg-muted underline underline-offset-4 hover:text-fg/70">
          {t("subscribe.signOut")}
        </button>
      </form>
    </>
  );
}
