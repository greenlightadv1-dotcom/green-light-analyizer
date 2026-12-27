"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { useTranslation } from "@/components/LocaleProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { allowConnection, denyConnection, type ConsentResult } from "@/app/oauth/consent/actions";

/**
 * The Claude connector's Allow page (§46). Shows who is asking, the account
 * they would read, where the browser goes back to (the MCP spec asks for the
 * redirect host to be shown), and what Claude can and cannot do.
 */
export function ConsentView({
  problem,
  request,
  account,
  blocked,
}: {
  problem: string | null;
  request: { clientName: string; host: string } | null;
  account: { name: string; email: string };
  blocked: string | null;
}) {
  const { t } = useTranslation();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const answer = (action: () => Promise<ConsentResult>) =>
    start(async () => {
      setError(null);
      const result = await action();
      if ("redirect" in result) {
        window.location.assign(result.redirect);
        return;
      }
      setError(
        result.error === "expired"
          ? t("claudeConnector.consent.expired")
          : result.error === "blocked"
            ? t("claudeConnector.consent.problems.blocked", { reason: result.reason ?? "" })
            : t(`claudeConnector.consent.problems.${result.error === "not_ready" ? "not_ready" : "failed"}`),
      );
    });

  const shell = (children: React.ReactNode) => (
    <div className="mx-auto w-full max-w-lg px-5 py-10 sm:py-16">
      <Link href="/" aria-label="Green Light" className="inline-block rounded-full focus-visible:focus-ring">
        <ThemedLogo size={36} />
      </Link>
      <div className="mt-7 rounded-card border border-line bg-surface p-6 sm:p-8">{children}</div>
    </div>
  );

  if (problem) return shell(<Alert tone="error">{t(`claudeConnector.consent.problems.${problem}`)}</Alert>);
  if (!request) return shell(<Alert tone="info">{t("claudeConnector.consent.expired")}</Alert>);

  const client = request.clientName;
  return shell(
    <>
      <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-2xl">{t("claudeConnector.consent.title", { client })}</h1>
      <p className="mt-3 text-sm leading-relaxed text-fg-muted">
        {t("claudeConnector.consent.lead", { client, name: account.name })}{" "}
        <span className="text-fg" dir="ltr">({account.email})</span>
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-control border border-line bg-surface-soft p-4">
          <p className="text-sm font-semibold text-fg">{t("claudeConnector.consent.canTitle")}</p>
          <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-fg-muted">
            <li>{t("claudeConnector.consent.can1")}</li>
            <li>{t("claudeConnector.consent.can2")}</li>
            <li>{t("claudeConnector.consent.can3")}</li>
            <li>{t("claudeConnector.consent.can4")}</li>
          </ul>
        </div>
        <div className="rounded-control border border-line bg-surface-soft p-4">
          <p className="text-sm font-semibold text-fg">{t("claudeConnector.consent.cannotTitle")}</p>
          <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-fg-muted">
            <li>{t("claudeConnector.consent.cannot1")}</li>
            <li>{t("claudeConnector.consent.cannot2")}</li>
          </ul>
        </div>
      </div>

      <p className="mt-5 text-sm font-medium text-fg">{t("claudeConnector.consent.returnsTo", { host: request.host })}</p>

      {blocked ? (
        <div className="mt-5">
          <Alert tone="error">{t("claudeConnector.consent.problems.blocked", { reason: blocked })}</Alert>
        </div>
      ) : null}
      {error ? (
        <div className="mt-5">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse">
        <Button type="button" disabled={pending || !!blocked} onClick={() => answer(allowConnection)}>
          {pending ? t("claudeConnector.consent.working") : t("claudeConnector.consent.allow")}
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => answer(denyConnection)}>
          {t("claudeConnector.consent.deny")}
        </Button>
      </div>
      <p className="mt-5 text-xs leading-relaxed text-fg-muted">{t("claudeConnector.consent.footer")}</p>
    </>,
  );
}
