"use client";

import { useActionState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { resetUserPassword, type ResetPasswordState } from "./actions";

/**
 * Reset another account's password. The new temporary password is shown once,
 * here, for the admin to hand over; it is never stored or shown again.
 */
export function ResetPasswordButton({ profileId, className }: { profileId: string; className: string }) {
  const { t } = useTranslation();
  const [state, formAction, pending] = useActionState<ResetPasswordState, FormData>(resetUserPassword, {
    errorKey: null,
    result: null,
  });

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm(t("adminAccounts.resetConfirm"))) e.preventDefault();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="profile_id" value={profileId} />
      <button type="submit" disabled={pending} aria-busy={pending} className={className}>
        {pending ? t("adminAccounts.resetting") : t("adminAccounts.resetTrigger")}
      </button>
      {state.errorKey ? (
        <p role="alert" className="text-xs text-danger">
          {t(state.errorKey)}
        </p>
      ) : null}
      {state.result ? (
        <div role="status" className="rounded-control border border-success/25 bg-success/10 p-3">
          <p className="text-xs text-fg-secondary">{t("adminAccounts.resetDone", { email: state.result.email })}</p>
          <code dir="ltr" className="mt-1.5 block rounded-chip bg-forest-strong px-3 py-2 font-mono text-sm break-all text-white">
            {state.result.tempPassword}
          </code>
        </div>
      ) : null}
    </form>
  );
}
