"use client";

import { useState, useTransition } from "react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useTranslation } from "@/components/LocaleProvider";
import type { DealStatus } from "@/lib/types/database";
import { DEAL_STATUS_LABEL_KEY, dealStatusChangeNeedsConfirm } from "@/lib/ui/status";
import { updateDealStatus } from "./actions";
import { showToast } from "@/components/ui/Toaster";

/**
 * Deal status transitions. Mirrors updateDealStatus, which is the actual rule:
 * parties move between the four negotiating states, only an admin marks a deal
 * paid once escrow clears, and a paid deal is closed to the parties.
 *
 * Every change asks first (the other party sees it, and "paid" is final for
 * them). The dialog stays open while the request runs, shows the server's
 * error if it fails, and "Status updated" appears only after it succeeded.
 */
const OPTIONS: DealStatus[] = ["new", "negotiating", "agreed", "disputed"];

export function StatusControl({
  chatId,
  current,
  isAdmin = false,
  demo = false,
  agreeNet = null,
}: {
  chatId: string;
  current: DealStatus;
  /**
   * The creator's side of an in-app deal with an amount: the amount and what
   * they receive after the fee, already formatted. Shown in the "Agreed"
   * dialog so the creator sees the net before saying yes (v0.0.1).
   */
  agreeNet?: { amount: string; net: string; fee: string } | null;
  /** Admins get the 'paid' option — the escrow reconciliation step. */
  isAdmin?: boolean;
  /** UI preview: the dialog works, but nothing is sent to the server. */
  demo?: boolean;
}) {
  const { t } = useTranslation();
  const [target, setTarget] = useState<DealStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  if (current === "paid" && !isAdmin) {
    return (
      <GlassPanel className="p-5">
        <h2 className="text-base font-semibold text-fg">{t("inbox.updateStatus")}</h2>
        <p className="mt-3 text-xs leading-relaxed text-fg-muted">{t("inbox.paidLockedNote")}</p>
      </GlassPanel>
    );
  }

  const options: DealStatus[] = isAdmin ? [...OPTIONS, "paid"] : OPTIONS;

  const confirm = () => {
    if (!target) return;
    setError(null);
    if (demo) {
      setTarget(null);
      setDone(true);
      return;
    }
    const data = new FormData();
    data.set("chat_id", chatId);
    data.set("deal_status", target);
    startTransition(async () => {
      try {
        const result = await updateDealStatus(null, data);
        if (result.ok) {
          setTarget(null);
          setDone(true);
          showToast(t("dealStatus.changed"));
        } else {
          setError(t(result.errorKey));
        }
      } catch {
        setError(t("ui.errors.network"));
      }
    });
  };

  return (
    <GlassPanel className="p-5">
      <h2 className="text-base font-semibold text-fg">{t("inbox.updateStatus")}</h2>

      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((option) => {
          const isCurrent = current === option;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={isCurrent}
              disabled={isCurrent}
              onClick={() => {
                if (!dealStatusChangeNeedsConfirm(current, option)) return;
                setDone(false);
                setError(null);
                setTarget(option);
              }}
              className={`rounded-chip border px-2.5 py-1.5 text-xs transition focus-visible:focus-ring ${
                isCurrent
                  ? "cursor-default border-success/30 bg-success/10 text-success"
                  : "border-line bg-surface-muted text-fg-secondary hover:bg-surface-hover hover:text-fg"
              }`}
            >
              {t(DEAL_STATUS_LABEL_KEY[option])}
            </button>
          );
        })}
      </div>

      {error && target === null ? (
        <p role="alert" className="mt-3 text-xs text-danger">
          {error}
        </p>
      ) : null}

      {done ? (
        <p role="status" className="mt-3 text-xs text-success">
          {t("dealStatus.changed")}
        </p>
      ) : null}

      <p className="mt-3 text-xs leading-relaxed text-fg-muted">
        {t(isAdmin ? "inbox.markPaidAdminNote" : "inbox.markPaidNote")}
      </p>

      <ConfirmDialog
        open={target !== null}
        onCancel={() => setTarget(null)}
        onConfirm={confirm}
        title={t("dealStatus.confirmTitle", { status: target ? t(DEAL_STATUS_LABEL_KEY[target]) : "" })}
        body={
          target === "agreed" && agreeNet
            ? t("dealStatus.confirmBodyAgreedNet", agreeNet)
            : t(target === "paid" ? "dealStatus.confirmBodyPaid" : "dealStatus.confirmBody")
        }
        confirmLabel={t("dealStatus.confirmButton")}
        pending={pending}
        error={error}
      />
    </GlassPanel>
  );
}
