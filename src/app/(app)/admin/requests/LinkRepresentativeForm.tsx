"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useTranslation } from "@/components/LocaleProvider";
import { linkRepresentative, type LinkState } from "./actions";

export function LinkRepresentativeForm() {
  const { t } = useTranslation();
  const [state, action, pending] = useActionState<LinkState, FormData>(linkRepresentative, { error: null, linked: false });
  return (
    <form action={action} className="space-y-3">
      <Field id="member_email" name="member_email" type="email" label={t("adminPages.requests.repEmail")} required autoComplete="off" />
      <Field id="company_email" name="company_email" type="email" label={t("adminPages.requests.companyEmail")} required autoComplete="off" />
      {state.error ? <Alert>{state.error}</Alert> : null}
      {state.linked ? <Alert tone="info">{t("adminPages.requests.linked")}</Alert> : null}
      <Button type="submit" disabled={pending} fullWidth={false}>
        {pending ? t("adminPages.requests.linking") : t("adminPages.requests.link")}
      </Button>
    </form>
  );
}
