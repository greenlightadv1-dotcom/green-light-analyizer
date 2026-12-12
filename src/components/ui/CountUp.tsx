"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A whole number that counts up from zero the first time it scrolls into
 * view (the 2026-12-12 redesign). Never shows a negative or a value above the
 * real one; reduced motion and server rendering show the real value at once.
 */
export function CountUp({ value, duration = 900, grouped = false }: { value: number; duration?: number; /** Thousands separators, for money. */ grouped?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || !Number.isFinite(value) || value <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - t0) / duration));
        const eased = 1 - Math.pow(1 - p, 3);
        setShown(Math.round(value * eased));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      setShown(0);
      raf = requestAnimationFrame(step);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration]);
  return <span ref={ref}>{grouped ? shown.toLocaleString("en-US") : shown}</span>;
}
