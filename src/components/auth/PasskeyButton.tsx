"use client";

import { useState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { Alert } from "@/components/ui/Alert";
import { browserHasPasskeys, passkeyProblem } from "@/lib/auth/passkeys";
import { createClient } from "@/lib/supabase/client";
import { PasskeyMark } from "./PasskeyMark";

const BASE =
  "group inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border px-5 text-[15px] font-semibold transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-px active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green disabled:cursor-not-allowed disabled:opacity-60";

/**
 * "Sign in with a passkey" (2026-12-22). Supabase runs the whole WebAuthn
 * ceremony in the browser (lib/auth/passkeys.ts) and opens the session in the
 * same cookies a password sign-in uses; the page then reloads into the app,
 * where the proxy applies the usual gates (two-factor code, forced password
 * change, account status).
 */
export function PasskeyButton({ next }: { next?: string }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const signIn = async () => {
    setProblem(null);
    if (!browserHasPasskeys()) return setProblem("unsupported");
    setBusy(true);
    try {
      const { data, error } = await createClient().auth.signInWithPasskey();
      if (error || !data?.session) {
        setProblem(passkeyProblem(error));
        setBusy(false);
        return;
      }
      // Same-origin path only: "//host" and "/\\host" start with "/" but leave the site.
      window.location.assign(next && /^\/(?![/\\])/.test(next) ? next : "/dashboard");
    } catch (error) {
      setProblem(passkeyProblem(error as { name?: string; message?: string }));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={signIn}
        disabled={busy}
        className={`${BASE} border-line-strong bg-surface text-fg shadow-[0_1px_2px_rgba(14,18,16,0.06)] hover:bg-surface-hover hover:shadow-[0_12px_28px_-18px_rgba(14,18,16,0.45)]`}
      >
        <PasskeyMark />
        {busy ? t("authFlow.passkey.signingIn") : t("authFlow.passkey.signIn")}
      </button>
      {problem ? <Alert>{t(`authFlow.passkey.errors.${problem}`)}</Alert> : null}
    </div>
  );
}
