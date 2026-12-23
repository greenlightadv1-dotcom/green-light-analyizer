"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { GLamp } from "@/components/g/GLamp";
import { useTranslation } from "@/components/LocaleProvider";
import { BUTTON_BASE, BUTTON_VARIANTS } from "@/components/ui/Button";
import {
  FREE_MONTH_APPLY_HREF,
  FREE_MONTH_DELAY_MS,
  freeMonthOfferCookie,
  readFreeMonthOutcome,
  saveFreeMonthOutcome,
  shouldShowFreeMonthOffer,
  type FreeMonthOutcome,
} from "@/lib/ui/free-month-offer";

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * "Apply now and get a month free" (owner request, 2026-12-22): an ad-style
 * popup on the public landing that opens a few seconds after the page loads,
 * once per browser (rules in lib/ui/free-month-offer.ts).
 *
 * Built on the native <dialog> like ui/Dialog, so it sits in the top layer
 * above G and the nav, traps focus and closes on Escape. Skip, Escape and a
 * backdrop click all count as "skipped"; the Apply button counts as
 * "applied" and goes to the creator journey of Get Started.
 */
export function FreeMonthPopup() {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const answered = useRef(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!shouldShowFreeMonthOffer(readFreeMonthOutcome(safeStorage()))) return;
    const timer = window.setTimeout(() => setOpen(true), FREE_MONTH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (open && el && !el.open) {
      el.showModal();
      content.current?.focus({ preventScroll: true });
    }
  }, [open]);

  function finish(outcome: FreeMonthOutcome) {
    if (!answered.current) {
      answered.current = true;
      saveFreeMonthOutcome(safeStorage(), outcome);
    }
    if (ref.current?.open) ref.current.close();
    setOpen(false);
  }

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault();
        finish("skipped");
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) finish("skipped");
      }}
      onClose={() => finish("skipped")}
      className="gl-dialog gl-dialog-panel m-auto w-[calc(100%-2rem)] max-w-[420px] overflow-hidden rounded-[28px] border border-line bg-surface p-0 text-fg backdrop:bg-transparent"
    >
      {/* Top band: G and the offer, the "ad" half of the card. */}
      <div className="relative flex flex-col items-center bg-forest-soft px-6 pb-7 pt-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(60% 70% at 50% 35%, rgba(98, 232, 35, 0.28), transparent 70%)" }}
        />
        <button
          type="button"
          onClick={() => finish("skipped")}
          className="absolute end-3 top-3 inline-flex h-9 items-center gap-1 rounded-full bg-surface/80 px-3.5 text-sm font-semibold text-fg shadow-sm ring-1 ring-line backdrop-blur transition hover:bg-surface focus-visible:focus-ring"
        >
          {t("freeMonth.skip")}
          <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 3.5 10.5 8 6 12.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="relative">
          <GLamp size={56} state="happy" />
        </div>
        <span className="relative -mt-2 inline-flex items-center rounded-full bg-brand-green px-4 py-1.5 text-sm font-bold text-ink shadow-sm">
          {t("freeMonth.badge")}
        </span>
      </div>

      {/* showModal() focuses the first control, which would ring Skip as if
          tabbed to. Start focus on the text instead; Tab still reaches both
          buttons. */}
      <div ref={content} tabIndex={-1} className="px-6 pb-6 pt-5 text-center outline-none">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent rtl:tracking-normal">{t("freeMonth.eyebrow")}</p>
        <h2 id={titleId} className="mt-2 text-2xl font-bold leading-tight tracking-tight text-fg rtl:tracking-normal">
          {t("freeMonth.title")}
        </h2>
        <p id={bodyId} className="mt-3 text-sm leading-relaxed text-fg-muted">
          {t("freeMonth.body")}
        </p>
        <Link
          href={FREE_MONTH_APPLY_HREF}
          onClick={() => {
            // Marks the account this browser opens next as coming from the offer.
            document.cookie = freeMonthOfferCookie(window.location.protocol === "https:");
            finish("applied");
          }}
          className={`${BUTTON_BASE} ${BUTTON_VARIANTS.primary} mt-6 w-full`}
        >
          {t("freeMonth.apply")}
        </Link>
      </div>
    </dialog>
  );
}
