"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useTranslation } from "@/components/LocaleProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { disconnectClaude } from "@/app/(app)/settings/claude-actions";
import type { ConnectionItem } from "@/lib/mcp/oauth-server";

/**
 * Settings → Claude (§44): the apps the person allowed through the Claude
 * connector, with Disconnect. `items` is null when migration 0063 is not
 * applied, which reads as "not switched on yet".
 */
export function ClaudeConnectionsCard({ items, demo = false }: { items: ConnectionItem[] | null; demo?: boolean }) {
  const { t, locale } = useTranslation();
  const [list, setList] = useState(items);
  const [notice, setNotice] = useState<"disconnected" | "failed" | null>(null);
  const [pending, start] = useTransition();
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

  const remove = (id: string) =>
    start(async () => {
      setNotice(null);
      const result = demo ? { ok: true } : await disconnectClaude(id);
      if (result.ok) {
        setList((current) => (current ?? []).filter((c) => c.id !== id));
        setNotice("disconnected");
      } else setNotice("failed");
    });

  return (
    <GlassPanel className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-fg">{t("claudeConnector.settings.title")}</h2>
          <p className="mt-1 text-sm text-fg-muted">{t("claudeConnector.settings.body")}</p>
        </div>
        <Link href="/claude" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
          {t("claudeConnector.settings.howTo")}
        </Link>
      </div>
      {notice ? (
        <div className="mt-4">
          <Alert tone={notice === "failed" ? "error" : "info"}>{t(`claudeConnector.settings.${notice}`)}</Alert>
        </div>
      ) : null}
      {list === null ? (
        <p className="mt-4 text-sm text-fg-muted">{t("claudeConnector.settings.unavailable")}</p>
      ) : list.length === 0 ? (
        <p className="mt-4 text-sm text-fg-muted">{t("claudeConnector.settings.empty")}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-control border border-line">
          {list.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-semibold text-fg">{c.clientName}</p>
                <p className="text-xs text-fg-muted">
                  {t("claudeConnector.settings.connected", { date: date(c.createdAt) })}
                  {c.lastUsedAt ? ` · ${t("claudeConnector.settings.lastUsed", { date: date(c.lastUsedAt) })}` : ""}
                </p>
              </div>
              <Button type="button" variant="outline" fullWidth={false} disabled={pending} onClick={() => remove(c.id)}>
                {t("claudeConnector.settings.disconnect")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </GlassPanel>
  );
}
