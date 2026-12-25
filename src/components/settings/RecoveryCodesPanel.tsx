"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "@/components/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { recoveryCodesFileText } from "@/lib/auth/recovery-codes-file";

/**
 * The ten recovery codes, shown once right after they are made. The person
 * copies or downloads them; nothing here is kept in the browser.
 */
export function RecoveryCodesPanel({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([recoveryCodesFileText(codes)], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "green-light-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-4 rounded-card border border-brand-green/40 bg-brand-green/5 p-4">
      <div>
        <h3 className="text-sm font-semibold text-fg">{t("authFlow.mfa.recovery.savedTitle")}</h3>
        <p className="mt-1 text-sm text-fg-secondary">{t("authFlow.mfa.recovery.savedBody")}</p>
      </div>
      <ul dir="ltr" className="grid grid-cols-2 gap-2 font-mono text-sm text-fg sm:grid-cols-5">
        {codes.map((c) => (
          <li key={c} className="rounded-lg border border-line bg-surface px-2 py-1.5 text-center select-all">{c}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" fullWidth={false} onClick={copy}>{copied ? t("authFlow.mfa.recovery.copied") : t("authFlow.mfa.recovery.copy")}</Button>
        <Button type="button" variant="outline" fullWidth={false} onClick={download}>{t("authFlow.mfa.recovery.download")}</Button>
        <Button type="button" fullWidth={false} onClick={onDone}>{t("authFlow.mfa.recovery.done")}</Button>
      </div>
    </motion.div>
  );
}
