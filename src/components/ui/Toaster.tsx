"use client";

import { useEffect, useRef, useState } from "react";

const EVENT = "gl:toast";

/**
 * Show a short confirmation ("Status updated") at the bottom of the screen.
 *
 * It repeats a success message the form already shows next to itself, so a
 * save is noticed even when that spot has scrolled away (often on a phone).
 * The inline message stays the one screen readers hear; the toast is visual
 * only (aria-hidden), so nothing is announced twice.
 */
export function showToast(text: string) {
  if (typeof window === "undefined" || !text) return;
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: text }));
}

/** Mounted once per shell. Shows the newest message for a few seconds. */
export function Toaster() {
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onToast = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      window.clearTimeout(timer.current);
      setToast({ id: Date.now(), text });
      timer.current = window.setTimeout(() => setToast(null), 2800);
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      window.clearTimeout(timer.current);
    };
  }, []);

  if (!toast) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-24 z-[65] flex justify-center px-4 lg:bottom-8">
      <p
        key={toast.id}
        className="app-toast flex items-center gap-2 rounded-full bg-forest px-4 py-2.5 text-sm font-medium text-white shadow-[0_18px_40px_-18px_rgba(14,18,16,0.6)] dark:bg-brand-green dark:text-ink"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        {toast.text}
      </p>
    </div>
  );
}
