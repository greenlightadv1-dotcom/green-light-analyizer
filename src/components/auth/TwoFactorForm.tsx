"use client";

import { useActionState } from "react";
import { motion } from "framer-motion";
import { verifySignInCode } from "@/app/(auth)/login/two-factor/actions";
import { useTranslation } from "@/components/LocaleProvider";
import { GLamp } from "@/components/g/GLamp";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { GlassPanel } from "@/components/ui/GlassPanel";
import type { ActionResult } from "@/lib/ui/action-result";
import { CodeInput } from "./CodeInput";

/** The sign-in's second step: the 6-digit code from the authenticator app. */
export function TwoFactorForm({ next }: { next?: string }) {
  const { t } = useTranslation();
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(verifySignInCode, null);
  return (
    <GlassPanel className="p-7 sm:p-8">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-5 flex items-center gap-3">
        <GLamp size={44} state={pending ? "thinking" : state && !state.ok ? "alert" : "happy"} />
        <p className="rounded-[16px] rounded-es-md border border-line bg-surface-muted px-3.5 py-2 text-sm text-fg-secondary">{t("authFlow.mfa.gChallenge")}</p>
      </motion.div>
      <h1 className="text-2xl font-bold text-fg sm:text-3xl">{t("authFlow.mfa.challengeTitle")}</h1>
      <p className="mt-1.5 text-sm text-fg-muted">{t("authFlow.mfa.challengeBody")}</p>
      <form action={action} className="mt-6 space-y-4">
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <CodeInput label={t("authFlow.mfa.codeLabel")} autoFocus />
        {state && !state.ok ? <Alert>{t(state.errorKey)}</Alert> : null}
        <Button type="submit" disabled={pending}>{pending ? t("authFlow.mfa.working") : t("authFlow.mfa.verify")}</Button>
      </form>
      <form action="/auth/signout" method="post" className="mt-5 text-center">
        <button type="submit" className="text-xs text-fg-muted underline underline-offset-2 hover:text-fg">{t("authFlow.mfa.otherAccount")}</button>
      </form>
    </GlassPanel>
  );
}
