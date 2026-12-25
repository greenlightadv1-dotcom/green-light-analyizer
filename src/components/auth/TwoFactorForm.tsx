"use client";

import { useActionState, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { redeemRecoveryCode, verifySignInCode } from "@/app/(auth)/login/two-factor/actions";
import { useTranslation } from "@/components/LocaleProvider";
import { GLamp } from "@/components/g/GLamp";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { GlassPanel } from "@/components/ui/GlassPanel";
import type { ActionResult } from "@/lib/ui/action-result";
import { CodeInput } from "./CodeInput";

/**
 * The sign-in's second step: the 6-digit code from the authenticator app, or
 * (lost phone, 2026-12-22) one of the recovery codes made when two-factor was
 * turned on.
 */
export function TwoFactorForm({ next }: { next?: string }) {
  const { t } = useTranslation();
  const [useBackup, setUseBackup] = useState(false);
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(verifySignInCode, null);
  const [backupState, backupAction, redeeming] = useActionState<ActionResult | null, FormData>(redeemRecoveryCode, null);
  const busy = pending || redeeming;
  const failed = useBackup ? backupState && !backupState.ok : state && !state.ok;
  return (
    <GlassPanel className="p-7 sm:p-8">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-5 flex items-center gap-3">
        <GLamp size={44} state={busy ? "thinking" : failed ? "alert" : "happy"} />
        <p className="rounded-[16px] rounded-es-md border border-line bg-surface-muted px-3.5 py-2 text-sm text-fg-secondary">{t("authFlow.mfa.gChallenge")}</p>
      </motion.div>
      <h1 className="text-2xl font-bold text-fg sm:text-3xl">{useBackup ? t("authFlow.mfa.recovery.title") : t("authFlow.mfa.challengeTitle")}</h1>
      <p className="mt-1.5 text-sm text-fg-muted">{useBackup ? t("authFlow.mfa.recovery.body") : t("authFlow.mfa.challengeBody")}</p>
      <AnimatePresence mode="wait" initial={false}>
        {useBackup ? (
          <motion.form key="backup" action={backupAction} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-fg-muted">{t("authFlow.mfa.recovery.label")}</span>
              <input
                name="recovery_code"
                required
                autoFocus
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={16}
                dir="ltr"
                placeholder="K7MQX-3HPRA"
                className="h-14 w-full rounded-control border border-line-strong bg-surface px-4 text-center font-mono text-xl tracking-[0.2em] text-fg uppercase placeholder:text-fg-muted/40 focus:border-forest focus:ring-3 focus:ring-brand-green/30 focus:outline-none dark:focus:border-brand-green"
              />
            </label>
            {backupState && !backupState.ok ? <Alert>{t(backupState.errorKey)}</Alert> : null}
            <Button type="submit" disabled={busy}>{redeeming ? t("authFlow.mfa.working") : t("authFlow.mfa.recovery.submit")}</Button>
          </motion.form>
        ) : (
          <motion.form key="code" action={action} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mt-6 space-y-4">
            {next ? <input type="hidden" name="next" value={next} /> : null}
            <CodeInput label={t("authFlow.mfa.codeLabel")} autoFocus />
            {state && !state.ok ? <Alert>{t(state.errorKey)}</Alert> : null}
            <Button type="submit" disabled={busy}>{pending ? t("authFlow.mfa.working") : t("authFlow.mfa.verify")}</Button>
          </motion.form>
        )}
      </AnimatePresence>
      <div className="mt-5 flex flex-col items-center gap-3 text-center">
        <button type="button" onClick={() => setUseBackup((v) => !v)} className="text-sm font-medium text-accent underline underline-offset-2">
          {useBackup ? t("authFlow.mfa.recovery.back") : t("authFlow.mfa.recovery.link")}
        </button>
        <form action="/auth/signout" method="post">
          <button type="submit" className="text-xs text-fg-muted underline underline-offset-2 hover:text-fg">{t("authFlow.mfa.otherAccount")}</button>
        </form>
      </div>
    </GlassPanel>
  );
}
