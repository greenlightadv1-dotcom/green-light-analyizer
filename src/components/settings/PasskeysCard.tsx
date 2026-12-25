"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PasskeyMark } from "@/components/auth/PasskeyMark";
import { useTranslation } from "@/components/LocaleProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { browserHasPasskeys, passkeyProblem } from "@/lib/auth/passkeys";
import { createClient } from "@/lib/supabase/client";

type Item = { id: string; friendly_name?: string; created_at: string; last_used_at?: string };

const DEMO_ITEMS: Item[] = [
  { id: "demo-1", friendly_name: "iCloud Keychain", created_at: "2026-12-20T10:00:00Z", last_used_at: "2026-12-22T08:30:00Z" },
];

/**
 * Settings → Passkeys (2026-12-22). Adds a passkey to the signed-in account
 * (Face ID, fingerprint or the device PIN; Supabase runs the WebAuthn
 * ceremony and keeps only the public key), lists them and removes one.
 * Everything goes through the person's own session; nothing here needs the
 * service role. Shown only when passkeys are switched on (lib/auth/passkeys.ts).
 */
export function PasskeysCard({ demo = false }: { demo?: boolean }) {
  const { t, locale } = useTranslation();
  const [items, setItems] = useState<Item[] | null>(demo ? DEMO_ITEMS : null);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<"added" | "removed" | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await createClient().auth.passkey.list();
    if (error) {
      setProblem(passkeyProblem(error));
      setItems([]);
      return;
    }
    setItems(data ?? []);
  }, []);

  useEffect(() => {
    if (demo) return;
    let alive = true;
    createClient()
      .auth.passkey.list()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setProblem(passkeyProblem(error));
        setItems(error ? [] : (data ?? []));
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setProblem(passkeyProblem(error as { name?: string; message?: string }));
        setItems([]);
      });
    return () => {
      alive = false;
    };
  }, [demo]);

  const add = async () => {
    setProblem(null);
    setNotice(null);
    if (demo) return setNotice("added");
    if (!browserHasPasskeys()) return setProblem("unsupported");
    setAdding(true);
    try {
      const { error } = await createClient().auth.registerPasskey();
      if (error) setProblem(passkeyProblem(error));
      else {
        setNotice("added");
        await load();
      }
    } catch (error) {
      setProblem(passkeyProblem(error as { name?: string; message?: string }));
    } finally {
      setAdding(false);
    }
  };

  const remove = async (id: string) => {
    setProblem(null);
    setNotice(null);
    if (demo) {
      setItems((prev) => (prev ?? []).filter((i) => i.id !== id));
      setConfirmId(null);
      return setNotice("removed");
    }
    setRemoving(true);
    const { error } = await createClient().auth.passkey.delete({ passkeyId: id });
    setRemoving(false);
    setConfirmId(null);
    if (error) return setProblem(passkeyProblem(error));
    setNotice("removed");
    await load();
  };

  const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(locale === "ar" ? "ar-EG" : locale, { day: "numeric", month: "short", year: "numeric" }) : null);

  return (
    <GlassPanel className="p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-fg">{t("authFlow.passkey.title")}</h2>
          <p className="mt-1 text-sm text-fg-secondary">{t("authFlow.passkey.body")}</p>
        </div>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-green/15 text-accent">
          <PasskeyMark />
        </span>
      </div>

      <div className="mt-5 space-y-3">
        {notice ? <Alert tone="info">{t(`authFlow.passkey.${notice}`)}</Alert> : null}
        {problem ? <Alert>{t(`authFlow.passkey.errors.${problem}`)}</Alert> : null}

        {items === null ? (
          <div aria-hidden className="h-12 animate-pulse rounded-card bg-surface-muted" />
        ) : items.length ? (
          <ul className="divide-y divide-line rounded-card border border-line">
            <AnimatePresence initial={false}>
              {items.map((p) => (
                <motion.li key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-fg">{p.friendly_name || t("authFlow.passkey.unnamed")}</p>
                    <p className="text-xs text-fg-muted">
                      {t("authFlow.passkey.addedOn", { date: day(p.created_at) ?? "" })}
                      {p.last_used_at ? ` · ${t("authFlow.passkey.lastUsed", { date: day(p.last_used_at) ?? "" })}` : ""}
                    </p>
                  </div>
                  {confirmId === p.id ? (
                    <div className="flex gap-2">
                      <Button type="button" variant="danger" fullWidth={false} disabled={removing} onClick={() => remove(p.id)}>{t("authFlow.passkey.removeConfirm")}</Button>
                      <Button type="button" variant="ghost" fullWidth={false} onClick={() => setConfirmId(null)}>{t("authFlow.mfa.cancel")}</Button>
                    </div>
                  ) : (
                    <Button type="button" variant="ghost" fullWidth={false} onClick={() => setConfirmId(p.id)}>{t("authFlow.passkey.remove")}</Button>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">{t("authFlow.passkey.none")}</p>
        )}

        <Button type="button" fullWidth={false} disabled={adding} onClick={add}>
          {adding ? t("authFlow.passkey.adding") : t("authFlow.passkey.add")}
        </Button>
      </div>
    </GlassPanel>
  );
}
