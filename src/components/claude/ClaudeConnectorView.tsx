"use client";

import Link from "next/link";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { useTranslation } from "@/components/LocaleProvider";
import { CopyButton } from "@/components/ui/CopyButton";
import { DISCORD_INVITE_URL } from "@/lib/constants/contact";

const STEPS = ["s1", "s2", "s3", "s4"] as const;
const TOOLS = [
  "analyze_on_green_light",
  "list_my_deals",
  "get_deal",
  "suggest_reply",
  "get_my_content_stats",
  "get_my_content_plan",
  "add_to_content_plan",
  "update_content_plan_item",
  "delete_content_plan_item",
  "save_my_style",
  "get_my_style",
] as const;

/** "Use Green Light inside Claude" (§46): how to add the connector, what it can read, and what it cannot do. */
export function ClaudeConnectorView({ url }: { url: string }) {
  const { t, locale } = useTranslation();
  const privacyHref = locale === "ar" ? "/privacy/ar" : "/privacy";

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-14">
      <header>
        <Link href="/" aria-label={t("claudeConnector.page.back")} className="inline-block rounded-full focus-visible:focus-ring">
          <ThemedLogo size={36} />
        </Link>
        <p className="mt-7 text-xs font-semibold uppercase tracking-wider text-accent">{t("claudeConnector.page.eyebrow")}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-fg sm:text-4xl">{t("claudeConnector.page.title")}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-fg-muted">{t("claudeConnector.page.lead")}</p>
      </header>

      <section className="mt-8 rounded-card border border-line bg-surface p-6 sm:p-8" aria-labelledby="url-h">
        <h2 id="url-h" className="text-sm font-semibold text-fg">{t("claudeConnector.page.urlLabel")}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <code className="rounded-control border border-line bg-surface-soft px-4 py-2 text-sm text-fg" dir="ltr">{url}</code>
          <CopyButton value={url} />
        </div>
        <p className="mt-4 text-xs leading-relaxed text-fg-muted">{t("claudeConnector.page.requirements")}</p>
      </section>

      <section className="mt-10" aria-labelledby="steps-h">
        <h2 id="steps-h" className="text-lg font-semibold text-fg">{t("claudeConnector.page.stepsTitle")}</h2>
        <ol className="mt-5">
          {STEPS.map((step, i) => (
            <li key={step} className="relative flex gap-4 pb-7 last:pb-0">
              {i < STEPS.length - 1 ? <span aria-hidden className="absolute start-[15px] top-9 bottom-0 w-px bg-line" /> : null}
              <span aria-hidden className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest text-sm font-semibold text-white dark:bg-brand-green dark:text-ink">
                {i + 1}
              </span>
              <div className="pt-1">
                <h3 className="font-semibold text-fg">{t(`claudeConnector.page.${step}t`)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-fg-muted">{t(`claudeConnector.page.${step}b`, { url })}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10 rounded-card border border-line bg-surface p-6 sm:p-8" aria-labelledby="tools-h">
        <h2 id="tools-h" className="text-lg font-semibold text-fg">{t("claudeConnector.page.toolsTitle")}</h2>
        <ul className="mt-4 space-y-3">
          {TOOLS.map((tool) => (
            <li key={tool} className="text-sm leading-relaxed text-fg-muted">
              <code className="me-2 rounded bg-surface-soft px-1.5 py-0.5 text-xs text-fg" dir="ltr">{tool}</code>
              {t(`claudeConnector.page.tools.${tool}`)}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 rounded-card bg-forest p-6 text-white sm:p-8" aria-labelledby="ro-h">
        <h2 id="ro-h" className="text-lg font-semibold">{t("claudeConnector.page.readOnlyTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/80">{t("claudeConnector.page.readOnlyBody")}</p>
      </section>

      <section className="mt-6 rounded-card border border-line bg-surface p-6 sm:p-8" aria-labelledby="pv-h">
        <h2 id="pv-h" className="text-lg font-semibold text-fg">{t("claudeConnector.page.privacyTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t("claudeConnector.page.privacyBody")}</p>
      </section>

      <nav className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold" aria-label={t("claudeConnector.page.title")}>
        <Link href={privacyHref} className="text-accent underline-offset-4 hover:underline">{t("claudeConnector.page.privacyLink")}</Link>
        <Link href="/settings" className="text-accent underline-offset-4 hover:underline">{t("claudeConnector.page.settingsLink")}</Link>
        <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className="text-accent underline-offset-4 hover:underline">{t("claudeConnector.page.supportLink")}</a>
        <Link href="/" className="text-fg-muted underline-offset-4 hover:underline">{t("claudeConnector.page.back")}</Link>
      </nav>
    </div>
  );
}
