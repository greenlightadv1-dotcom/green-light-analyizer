"use client";

import { useState, useTransition } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { showInvitePreview } from "@/app/(app)/admin/replies/actions";
import type { InvitePreview as Preview } from "@/lib/invites/tracking";

/**
 * "Show the invite as it was sent": fetches the email from Resend on demand
 * and draws it in an iframe with sandbox="" (no scripts, no forms, no
 * navigation out of it), on white like an inbox. Links in it are already
 * disabled server-side (safeInviteHtml).
 */
export function InvitePreview({ inviteId }: { inviteId: number }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [pending, start] = useTransition();

  const toggle = () => {
    if (open) return setOpen(false);
    setOpen(true);
    if (!preview || !preview.ok) {
      start(async () => {
        try {
          setPreview(await showInvitePreview(inviteId));
        } catch {
          setPreview({ ok: false, code: "unavailable" });
        }
      });
    }
  };

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="rounded-chip border border-line bg-surface-muted px-3 py-1.5 text-xs text-fg hover:bg-surface-hover focus-visible:focus-ring"
      >
        {open ? t("inviteReplies.hidePreview") : t("inviteReplies.showPreview")}
      </button>
      {open ? (
        <div className="mt-3">
          {pending || !preview ? (
            <p className="text-xs text-fg-muted">{t("inviteReplies.loadingPreview")}</p>
          ) : !preview.ok ? (
            <p className="text-xs text-fg-muted">{t(`inviteReplies.previewError.${preview.code}`)}</p>
          ) : preview.html ? (
            <iframe
              title={t("inviteReplies.previewTitle")}
              sandbox=""
              referrerPolicy="no-referrer"
              srcDoc={preview.html}
              className="h-[560px] w-full rounded-control border border-line bg-white"
            />
          ) : (
            <pre dir="auto" className="whitespace-pre-wrap break-words rounded-control border border-line bg-surface-muted p-4 font-sans text-sm text-fg">
              {preview.text ?? ""}
            </pre>
          )}
        </div>
      ) : null}
    </div>
  );
}
