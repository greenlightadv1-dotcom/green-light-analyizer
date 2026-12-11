"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import { BTN_PRIMARY } from "@/components/wallet/classes";
import { detectDevice, type DeviceKind } from "@/lib/pwa/device";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const noopSubscribe = () => () => {};
const DEVICES: DeviceKind[] = ["iphone", "android", "windows", "mac", "other"];

/**
 * How the app installs on each device. The page picks the visitor's device and
 * still lets them open any other. Where the browser offers a native install
 * prompt (Chrome and Edge), a button runs it; elsewhere the steps are the way.
 */
export function DownloadView() {
  const { t } = useTranslation();
  // Read from the browser without an effect: the server renders "other" and
  // "not installed", and the client reads the real values after hydration.
  const detected = useSyncExternalStore(
    noopSubscribe,
    () => detectDevice(navigator.userAgent, navigator.maxTouchPoints),
    () => "other" as DeviceKind,
  );
  const standalone = useSyncExternalStore(
    noopSubscribe,
    () => window.matchMedia("(display-mode: standalone)").matches,
    () => false,
  );
  const [picked, setPicked] = useState<DeviceKind | null>(null);
  const device = picked ?? detected;
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPrompt(null);
  };

  const steps = ["s1", "s2", "s3", "s4"].map((k) => t(`download.${device}.${k}`)).filter((s) => s);
  const note = t(`download.${device}.note`);

  return (
    <>
      <SectionHeader title={t("download.title")} description={t("download.description")} />

      <GlassPanel className="p-6">
        {standalone ? (
          <p className="text-sm font-medium text-accent">{t("download.alreadyInstalled")}</p>
        ) : installed ? (
          <p className="text-sm font-medium text-accent">{t("download.installed")}</p>
        ) : prompt ? (
          <button type="button" onClick={install} className={BTN_PRIMARY}>{t("download.installNow")}</button>
        ) : null}

        <div role="tablist" aria-label={t("download.stepsTitle")} className="mt-4 flex flex-wrap gap-2">
          {DEVICES.filter((d) => d !== "other" || device === "other").map((d) => (
            <button
              key={d}
              role="tab"
              type="button"
              aria-selected={d === device}
              onClick={() => setPicked(d)}
              className={`min-h-11 rounded-full border px-4 text-sm transition ${d === device ? "border-brand-green bg-brand-green/15 font-medium text-fg" : "border-fg/15 text-fg-muted hover:bg-fg/5"}`}
            >
              {t(`download.devices.${d}`)}
            </button>
          ))}
        </div>

        <h2 className="mt-5 text-base font-semibold text-fg">{t("download.stepsTitle")}</h2>
        <ol className="mt-3 space-y-3 text-sm leading-relaxed text-fg">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-green/15 text-xs font-semibold text-accent">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        {note ? <p className="mt-4 text-sm leading-relaxed text-fg-muted">{note}</p> : null}
        <p className="mt-2 text-xs text-fg-muted">{t("download.labelsNote")}</p>
      </GlassPanel>

      <GlassPanel className="mt-4 p-6">
        <h2 className="text-base font-semibold text-fg">{t("download.whyTitle")}</h2>
        <ul className="mt-3 space-y-2 text-sm text-fg-muted">
          {["why1", "why2", "why3"].map((k) => (
            <li key={k} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-green" aria-hidden /><span>{t(`download.${k}`)}</span></li>
          ))}
        </ul>
      </GlassPanel>
    </>
  );
}
