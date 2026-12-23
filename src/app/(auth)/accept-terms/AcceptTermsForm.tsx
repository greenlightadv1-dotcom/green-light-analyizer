"use client";

import { useActionState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { ConsentCheckbox } from "@/components/legal/ConsentCheckbox";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { acceptTerms, type AcceptTermsState } from "./actions";

export function AcceptTermsForm() {
  const { t } = useTranslation();
  const [state, action, pending] = useActionState<AcceptTermsState, FormData>(acceptTerms, { error: null });
  return (
    <>
      <form action={action} className="mt-6 space-y-4">
        <ConsentCheckbox error={state.error === "required" ? t("consent.required") : null} />
        {state.error === "failed" ? <Alert>{t("consent.gate.failed")}</Alert> : null}
        <Button type="submit" disabled={pending}>
          {pending ? t("consent.gate.saving") : t("consent.gate.submit")}
        </Button>
      </form>
      <form action="/auth/signout" method="post" className="mt-3 text-center">
        <button type="submit" className="text-sm text-fg-muted underline-offset-2 hover:underline">
          {t("consent.gate.signOut")}
        </button>
      </form>
    </>
  );
}
