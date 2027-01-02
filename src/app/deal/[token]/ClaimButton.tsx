"use client";

import { useActionState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { BTN_PRIMARY } from "@/components/wallet/classes";
import { claimDealRoom, type ClaimState } from "./actions";

/** The one press that opens the email deal room in the signed-in company's account. */
export function ClaimButton({ token }: { token: string }) {
  const { t } = useTranslation();
  const [state, action, pending] = useActionState<ClaimState, FormData>(claimDealRoom.bind(null, token), { errorKey: null });
  return (
    <form action={action} className="mt-6">
      <button type="submit" disabled={pending} className={BTN_PRIMARY}>
        {pending ? t("dealLink.opening") : t("dealLink.claim")}
      </button>
      <p className="mt-2 text-xs text-fg-muted">{t("dealLink.claimNote")}</p>
      {state.errorKey ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {t(state.errorKey)}
        </p>
      ) : null}
    </form>
  );
}
