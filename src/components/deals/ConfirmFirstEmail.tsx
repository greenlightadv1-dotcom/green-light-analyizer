"use client";

import { useFormStatus } from "react-dom";
import { useTranslation } from "@/components/LocaleProvider";

function Confirm() {
  const { pending } = useFormStatus();
  const { t } = useTranslation();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center rounded-full bg-brand-green px-5 text-sm font-semibold text-ink transition hover:brightness-110 focus-visible:focus-ring disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? t("common.sending") : t("firstEmail.confirm")}
    </button>
  );
}

/**
 * Shown when the message would be the first email to an address the creator
 * typed in the Manual Analyzer. Nothing has been stored or sent at this point.
 */
export function ConfirmFirstEmail({
  chatId,
  pending,
  action,
}: {
  chatId: string;
  pending: { address: string; text: string };
  action: (formData: FormData) => void;
}) {
  const { t } = useTranslation();
  return (
    <form action={action} role="group" aria-label={t("firstEmail.title")} className="space-y-2.5 rounded-control border border-warning/30 bg-warning/10 p-3.5">
      <input type="hidden" name="chat_id" value={chatId} />
      <input type="hidden" name="message_text" value={pending.text} />
      <input type="hidden" name="confirm_email" value="1" />
      <p className="text-sm font-semibold text-fg">{t("firstEmail.title")}</p>
      <p dir="ltr" className="text-start font-mono text-sm break-all text-fg">{pending.address}</p>
      <p className="max-h-32 overflow-y-auto text-xs leading-relaxed whitespace-pre-wrap text-fg-secondary">{pending.text}</p>
      <p className="text-xs leading-relaxed text-fg-muted">{t("firstEmail.body")}</p>
      <Confirm />
    </form>
  );
}
