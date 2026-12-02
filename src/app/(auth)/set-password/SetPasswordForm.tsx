"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useTranslation } from "@/components/LocaleProvider";
import { setPassword, type SetPasswordState } from "./actions";

function SubmitButton() {
  const { t } = useTranslation();
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? t("authPages.setPassword.submitting") : t("authPages.setPassword.submit")}
    </Button>
  );
}

export function SetPasswordForm() {
  const { t } = useTranslation();
  const [state, formAction] = useActionState<SetPasswordState, FormData>(
    setPassword,
    { error: null },
  );

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <Field
        id="password"
        name="password"
        type="password"
        label={t("authPages.setPassword.newPassword")}
        autoComplete="new-password"
        hint={t("authPages.setPassword.hint")}
        required
      />
      <Field
        id="confirm"
        name="confirm"
        type="password"
        label={t("authPages.setPassword.confirm")}
        autoComplete="new-password"
        required
      />

      {state.error ? <Alert>{state.error}</Alert> : null}

      <SubmitButton />
    </form>
  );
}
