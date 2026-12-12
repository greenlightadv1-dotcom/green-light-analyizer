"use client";

import { useEffect } from "react";

/**
 * The redesign's atmosphere for the signed-in app and the sign-in screens:
 * a soft lime and forest light behind the page, a fine grain over it, and a
 * spotlight on card borders that follows the pointer (same language as the
 * landing). Decorative only: pointer-events none and aria-hidden. Touch
 * devices and reduced-motion users get the still light, no tracking.
 */
export function AppBackdrop() {
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduce) return;
    let last: HTMLElement | null = null;
    let raf = 0;
    let ev: PointerEvent | null = null;
    const apply = () => {
      raf = 0;
      if (!ev) return;
      const target = ev.target instanceof Element ? ev.target.closest<HTMLElement>(".glass-panel") : null;
      if (last && last !== target) last.removeAttribute("data-lit");
      last = target;
      if (!target) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      target.style.setProperty("--my", `${ev.clientY - r.top}px`);
      target.setAttribute("data-lit", "");
    };
    const onMove = (e: PointerEvent) => {
      ev = e;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      last?.removeAttribute("data-lit");
      last = null;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      onLeave();
    };
  }, []);

  return (
    <>
      <div aria-hidden className="app-ambient">
        <span className="app-ambient-a" />
        <span className="app-ambient-b" />
      </div>
      <div aria-hidden className="app-grain" />
    </>
  );
}
