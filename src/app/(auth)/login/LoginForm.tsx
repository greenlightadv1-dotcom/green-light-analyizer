"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useTranslation } from "@/components/LocaleProvider";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { login, type LoginState } from "./actions";

function SubmitButton() {
  const { t } = useTranslation();
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? t("authPages.login.submitting") : t("authPages.login.submit")}
    </Button>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const { t } = useTranslation();
  const [state, formAction] = useActionState<LoginState, FormData>(login, {
    error: null,
  });

  return (
    <form action={formAction} className="mt-6 space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <Field
        id="email"
        name="email"
        type="email"
        label={t("authPages.login.email")}
        autoComplete="email"
        placeholder="you@example.com"
        required
      />
      <Field
        id="password"
        name="password"
        type="password"
        label={t("authPages.login.password")}
        autoComplete="current-password"
        placeholder="••••••••"
        required
      />

      <TurnstileWidget resetKey={state} />

      {state.error ? <Alert>{state.error}</Alert> : null}

      <SubmitButton />
    </form>
  );
}
