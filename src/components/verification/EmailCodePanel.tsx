"use client";

import { useActionState, useState, useTransition } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { confirmEmailCode, sendEmailCode } from "@/app/verification/actions";
import type { ActionResult } from "@/lib/ui/action-result";

const BTN = "inline-flex h-10 items-center justify-center rounded-control border border-line bg-surface-muted px-4 text-sm text-fg hover:bg-surface-hover focus-visible:focus-ring disabled:opacity-60";

/**
 * 0049: proves the applicant controls the address on the account. The code is
 * always sent to the profile's own email, never to a typed address.
 */
export function EmailCodePanel({ email, verified, demo = false }: { email: string; verified: boolean; demo?: boolean }) {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, startSend] = useTransition();
  const [state, confirm, confirming] = useActionState<ActionResult | null, FormData>(confirmEmailCode, null);

  if (verified || (state && state.ok)) {
    return <p className="mb-4 rounded-card border border-success/30 bg-success/10 p-4 text-sm text-fg">{t("verification.emailCode.done")}</p>;
  }
  return (
    <GlassPanel className="mb-4 space-y-3 p-5">
      <h2 className="text-sm font-semibold text-fg">{t("verification.emailCode.title")}</h2>
      <p className="text-sm text-fg-secondary">{t("verification.emailCode.desc", { email })}</p>
      <div className="flex flex-wrap items-end gap-3">
        <button
          type="button"
          disabled={sending || demo}
          className={BTN}
          onClick={() =>
            startSend(async () => {
              const r = await sendEmailCode();
              setSent(r.ok);
              setSendError(r.ok ? null : r.errorKey);
            })
          }
        >
          {sent ? t("verification.emailCode.resend") : t("verification.emailCode.send")}
        </button>
        <form action={demo ? undefined : confirm} className="flex items-end gap-2">
          <label className="text-sm text-fg-secondary">
            <span className="mb-1 block">{t("verification.emailCode.label")}</span>
            <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} dir="ltr" className="h-10 w-36 rounded-control border border-line bg-surface px-3 text-fg" />
          </label>
          <button type="submit" disabled={confirming || demo} className={BTN}>{t("verification.emailCode.confirm")}</button>
        </form>
      </div>
      {sent ? <p className="text-sm text-success">{t("verification.emailCode.sent")}</p> : null}
      {sendError ? <p role="alert" className="text-sm text-danger">{t(sendError)}</p> : null}
      {state && !state.ok ? <p role="alert" className="text-sm text-danger">{t(state.errorKey)}</p> : null}
    </GlassPanel>
  );
}
