"use client";

import { useActionState, useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { confirmTwoFactor, disableTwoFactor, newRecoveryCodes, startTwoFactor, type CodesResult, type EnrollState } from "@/app/(app)/settings/two-factor-actions";
import { CodeInput } from "@/components/auth/CodeInput";
import { useTranslation } from "@/components/LocaleProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { GlassPanel } from "@/components/ui/GlassPanel";
import type { ActionResult } from "@/lib/ui/action-result";
import { RecoveryCodesPanel } from "./RecoveryCodesPanel";

/**
 * Settings → Two-factor sign-in. Setup shows the QR code Supabase Auth made
 * for a new authenticator factor; the first code from the app confirms it.
 * Turning it off asks for a current code (two-factor-actions.ts).
 *
 * Recovery codes (2026-12-22): shown once after turning it on, and again
 * whenever the person makes new ones (a current code is asked first).
 */
const DEMO_CODES = ["K7MQX-3HPRA", "TW9EB-MZ4QK", "PH2RD-8XNCV", "Y6GJF-QA3WT", "N4KZC-7RHMS", "B8VXQ-2JDPE", "M3TRW-K9FAY", "G5HNP-XC6ZQ", "R2DYK-W7MTB", "E9QSA-4PJHX"];

export function TwoFactorCard({ enabled, recoveryLeft = null, demo = false }: { enabled: boolean; recoveryLeft?: number | null; demo?: boolean }) {
  const { t } = useTranslation();
  const [on, setOn] = useState(enabled);
  const [enroll, setEnroll] = useState<EnrollState>({ status: "idle" });
  const [starting, startTransition] = useTransition();
  const [askOff, setAskOff] = useState(false);
  const [askNewCodes, setAskNewCodes] = useState(false);
  const [shownCodes, setShownCodes] = useState<string[] | null>(null);
  const [left, setLeft] = useState<number | null>(recoveryLeft);
  // The card's own state follows each result inside the action, not in an effect.
  const [confirmState, confirmAction, confirming] = useActionState<CodesResult | null, FormData>(async (prev, fd) => {
    const r = await confirmTwoFactor(prev, fd);
    if (r.ok) {
      setOn(true);
      setEnroll({ status: "idle" });
      setShownCodes(r.codes);
      setLeft(r.codes ? r.codes.length : null);
    }
    return r;
  }, null);
  const [codesState, codesAction, makingCodes] = useActionState<CodesResult | null, FormData>(async (prev, fd) => {
    const r = await newRecoveryCodes(prev, fd);
    if (r.ok) {
      setAskNewCodes(false);
      setShownCodes(r.codes);
      setLeft(r.codes ? r.codes.length : null);
    }
    return r;
  }, null);
  const [offState, offAction, turningOff] = useActionState<ActionResult | null, FormData>(async (prev, fd) => {
    const r = await disableTwoFactor(prev, fd);
    if (r.ok) {
      setOn(false);
      setAskOff(false);
      setShownCodes(null);
      setLeft(null);
    }
    return r;
  }, null);
  const begin = () => {
    if (demo) return setEnroll({ status: "ready", factorId: "00000000-0000-4000-8000-000000000000", qr: "", secret: "JBSWY3DPEHPK3PXP" });
    startTransition(async () => setEnroll(await startTwoFactor()));
  };

  return (
    <GlassPanel className="p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-fg">{t("authFlow.mfa.title")}</h2>
          <p className="mt-1 text-sm text-fg-secondary">{t("authFlow.mfa.body")}</p>
        </div>
        <span className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${on ? "bg-brand-green/15 text-accent" : "bg-surface-muted text-fg-muted"}`}>
          <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${on ? "bg-brand-green" : "bg-fg-muted/50"}`} />
          {on ? t("authFlow.mfa.on") : t("authFlow.mfa.off")}
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {enroll.status === "ready" ? (
          <motion.form
            key="enroll"
            action={demo ? undefined : confirmAction}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-5 space-y-4 overflow-hidden"
          >
            <input type="hidden" name="factor_id" value={enroll.factorId} />
            <p className="text-sm text-fg-secondary">{t("authFlow.mfa.scan")}</p>
            <div className="flex flex-col items-center gap-3 rounded-card border border-line bg-white p-4 sm:flex-row sm:items-start">
              {enroll.qr ? (
                // Supabase returns the QR code as an SVG data URI.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={enroll.qr} alt="" width={168} height={168} className="h-[168px] w-[168px]" />
              ) : (
                <div aria-hidden className="grid h-[168px] w-[168px] place-items-center rounded-lg bg-surface-muted text-xs text-fg-muted">QR</div>
              )}
              <div className="min-w-0 text-ink">
                <p className="text-xs text-black/60">{t("authFlow.mfa.secretLabel")}</p>
                <p dir="ltr" className="mt-1 font-mono text-sm break-all select-all">{enroll.secret}</p>
              </div>
            </div>
            <CodeInput label={t("authFlow.mfa.codeLabel")} />
            {confirmState && !confirmState.ok ? <Alert>{t(confirmState.errorKey)}</Alert> : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type={demo ? "button" : "submit"}
                disabled={confirming}
                fullWidth={false}
                onClick={demo ? () => { setOn(true); setEnroll({ status: "idle" }); setShownCodes(DEMO_CODES); setLeft(DEMO_CODES.length); } : undefined}
              >
                {confirming ? t("authFlow.mfa.working") : t("authFlow.mfa.confirm")}
              </Button>
              <Button type="button" variant="ghost" fullWidth={false} onClick={() => setEnroll({ status: "idle" })}>{t("authFlow.mfa.cancel")}</Button>
            </div>
          </motion.form>
        ) : shownCodes ? (
          <motion.div key="codes" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <RecoveryCodesPanel codes={shownCodes} onDone={() => setShownCodes(null)} />
          </motion.div>
        ) : askNewCodes ? (
          <motion.form key="newcodes" action={demo ? undefined : codesAction} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-5 space-y-4 overflow-hidden">
            <p className="text-sm text-fg-secondary">{t("authFlow.mfa.recovery.newBody")}</p>
            <CodeInput label={t("authFlow.mfa.codeLabel")} />
            {codesState && !codesState.ok ? <Alert>{t(codesState.errorKey)}</Alert> : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type={demo ? "button" : "submit"}
                disabled={makingCodes}
                fullWidth={false}
                onClick={demo ? () => { setAskNewCodes(false); setShownCodes(DEMO_CODES); } : undefined}
              >
                {makingCodes ? t("authFlow.mfa.working") : t("authFlow.mfa.recovery.make")}
              </Button>
              <Button type="button" variant="ghost" fullWidth={false} onClick={() => setAskNewCodes(false)}>{t("authFlow.mfa.cancel")}</Button>
            </div>
          </motion.form>
        ) : askOff ? (
          <motion.form key="off" action={demo ? undefined : offAction} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-5 space-y-4 overflow-hidden">
            <p className="text-sm text-fg-secondary">{t("authFlow.mfa.turnOffBody")}</p>
            <CodeInput label={t("authFlow.mfa.codeLabel")} />
            {offState && !offState.ok ? <Alert>{t(offState.errorKey)}</Alert> : null}
            <div className="flex flex-wrap gap-2">
              <Button type={demo ? "button" : "submit"} variant="danger" disabled={turningOff} fullWidth={false}>{turningOff ? t("authFlow.mfa.working") : t("authFlow.mfa.turnOff")}</Button>
              <Button type="button" variant="ghost" fullWidth={false} onClick={() => setAskOff(false)}>{t("authFlow.mfa.cancel")}</Button>
            </div>
          </motion.form>
        ) : (
          <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-5 space-y-3">
            {confirmState?.ok ? <Alert tone="info">{t("authFlow.mfa.enabled")}</Alert> : null}
            {offState?.ok ? <Alert tone="info">{t("authFlow.mfa.disabled")}</Alert> : null}
            {enroll.status === "error" ? <Alert>{t(enroll.errorKey)}</Alert> : null}
            {on ? (
              <>
                <p className="text-sm text-fg-secondary">
                  {left === null ? t("authFlow.mfa.recovery.none") : t("authFlow.mfa.recovery.left", { count: left })}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" fullWidth={false} onClick={() => setAskNewCodes(true)}>{t("authFlow.mfa.recovery.makeNew")}</Button>
                  <Button type="button" variant="ghost" fullWidth={false} onClick={() => setAskOff(true)}>{t("authFlow.mfa.turnOff")}</Button>
                </div>
              </>
            ) : (
              <Button type="button" fullWidth={false} disabled={starting} onClick={begin}>{starting ? t("authFlow.mfa.working") : t("authFlow.mfa.start")}</Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </GlassPanel>
  );
}
