"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "@/components/LocaleProvider";
import { Alert } from "@/components/ui/Alert";
import { PLATFORM_TILE } from "@/lib/ui/logo-tile";
import type { ConnectStepData } from "@/lib/verification/connect-step";

/**
 * The creator application's first step (owner request, 2026-12-13): connect
 * one channel through the platform's own sign-in, which proves it is theirs.
 * Each Connect is a plain link to the existing connection routes, which bring
 * the person back here with the result.
 */
export function ConnectStep({ data, demo, children }: { data: ConnectStepData; demo: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const { options, notice } = data;
  return (
    <div className="space-y-4">
      {notice ? (
        notice.kind === "done" ? (
          <Alert tone="info">{t("authFlow.connect.done", { platform: t(`authFlow.connect.platform.${notice.platform}`) })}</Alert>
        ) : (
          <Alert>{t(notice.kind === "taken" ? "authFlow.connect.taken" : "authFlow.connect.failed")}</Alert>
        )
      ) : null}

      {options.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {options.map((o, i) => {
            const tile = PLATFORM_TILE[o.platform];
            return (
              <motion.li
                key={o.platform}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 + i * 0.06, duration: 0.35 }}
                className={`flex items-center gap-3 rounded-card border p-4 transition ${o.connected ? "border-brand-green/50 bg-brand-green/8" : "border-line bg-surface hover:border-line-strong"}`}
              >
                <span className="app-logo-tile" style={{ background: tile.bg, color: tile.fg }} aria-hidden="true">
                  {tile.letter}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-fg">{t(`authFlow.connect.platform.${o.platform}`)}</span>
                  {o.connected ? (
                    <span dir="auto" className="block truncate text-xs text-accent">
                      ✓ {t("authFlow.connect.connected")}
                      {o.handle ? ` · ${o.handle}` : ""}
                    </span>
                  ) : null}
                </span>
                {o.connected ? (
                  <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-brand-green text-sm font-bold text-ink">✓</span>
                ) : (
                  <a
                    href={demo ? undefined : o.startUrl}
                    aria-disabled={demo || undefined}
                    className="inline-flex h-9 items-center rounded-full bg-forest px-4 text-sm font-semibold text-white transition hover:bg-forest-strong focus-visible:focus-ring dark:bg-brand-green dark:text-ink"
                  >
                    {t("authFlow.connect.connect")}
                  </a>
                )}
              </motion.li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-control border border-line bg-surface-muted p-4 text-sm text-fg-secondary">{t("authFlow.connect.none")}</p>
      )}

      <p className="text-xs leading-relaxed text-fg-muted">{t("authFlow.connect.onlyPublic")}</p>
      {children}
    </div>
  );
}
