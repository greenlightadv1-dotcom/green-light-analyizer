"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import {
  disablePush,
  enablePush,
  iosNeedsInstall,
  isSubscribed,
  pushAvailable,
  pushSupported,
} from "@/lib/push/client";

type View = "loading" | "hidden" | "unsupported" | "ios" | "denied" | "enabled" | "prompt";

/**
 * The "Download / enable notifications" card. Web Push is the only channel that
 * reaches a device for free (§25 follow-up), and on iOS it only works once the
 * site is added to the home screen — so this card detects the platform and
 * shows the right path: a one-tap enable on Android/desktop, or the
 * add-to-home-screen steps on iOS. Renders nothing when the feature isn't
 * configured (no VAPID key) or the browser can't do push.
 */
export function EnableNotifications() {
  const { t } = useTranslation();
  const [view, setView] = useState<View>("loading");
  const [busy, setBusy] = useState(false);

  // Returns the view rather than setting it, so the effect never calls setState
  // synchronously (the first setView happens after an await, in a microtask).
  const resolveView = useCallback(async (): Promise<View> => {
    if (!pushAvailable()) return "hidden";
    // iOS check comes first: Safari exposes no Push/Notification APIs in a
    // normal tab (so pushSupported() is false there), but that's precisely
    // because the site must be added to the home screen first — show the
    // install steps, not "unsupported".
    if (iosNeedsInstall()) return "ios";
    if (!pushSupported()) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    return (await isSubscribed()) ? "enabled" : "prompt";
  }, []);

  // Set state only in the promise continuation, never in the effect body, so
  // it isn't a synchronous setState-in-effect.
  useEffect(() => {
    let active = true;
    void resolveView().then((v) => {
      if (active) setView(v);
    });
    return () => {
      active = false;
    };
  }, [resolveView]);

  const onEnable = useCallback(async () => {
    setBusy(true);
    const result = await enablePush();
    setBusy(false);
    if (result.ok) return setView("enabled");
    if (result.reason === "denied") return setView("denied");
    setView(await resolveView());
  }, [resolveView]);

  const onDisable = useCallback(async () => {
    setBusy(true);
    await disablePush();
    setBusy(false);
    setView("prompt");
  }, []);

  if (view === "loading" || view === "hidden") return null;

  return (
    <section className="rounded-control border border-brand-green/25 bg-brand-green/5 p-4">
      <h3 className="text-sm font-semibold text-fg">{t("push.title")}</h3>
      <p className="mt-1 text-xs leading-relaxed text-fg-muted">{t("push.benefit")}</p>

      {view === "prompt" ? (
        <button
          type="button"
          onClick={onEnable}
          disabled={busy}
          className="mt-3 inline-flex items-center justify-center rounded-lg border border-brand-green/30 bg-brand-green/10 px-4 py-2 text-xs font-medium text-accent transition hover:bg-brand-green/20 disabled:opacity-50"
        >
          {busy ? t("push.enabling") : t("push.enable")}
        </button>
      ) : null}

      {view === "enabled" ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-accent">{t("push.enabled")}</span>
          <button
            type="button"
            onClick={onDisable}
            disabled={busy}
            className="text-xs text-fg-muted underline underline-offset-4 transition hover:text-fg/80 disabled:opacity-50"
          >
            {t("push.turnOff")}
          </button>
        </div>
      ) : null}

      {view === "ios" ? (
        <div className="mt-3 text-xs leading-relaxed text-fg-muted">
          <p className="font-medium text-fg">{t("push.iosTitle")}</p>
          <ol className="mt-1.5 list-decimal space-y-1 ps-5">
            <li>{t("push.iosStep1")}</li>
            <li>{t("push.iosStep2")}</li>
            <li>{t("push.iosStep3")}</li>
          </ol>
        </div>
      ) : null}

      {view === "denied" ? (
        <p className="mt-3 text-xs leading-relaxed text-warning/70">{t("push.denied")}</p>
      ) : null}

      {view === "unsupported" ? (
        <p className="mt-3 text-xs leading-relaxed text-fg-muted">{t("push.unsupported")}</p>
      ) : null}
    </section>
  );
}
