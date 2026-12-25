"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { drawG, hexRgb, mix, type GMood, type Rgb } from "@/lib/g/draw";

export type GLampState = "idle" | "wake" | "listening" | "thinking" | "speaking" | "happy" | "alert";

/** Canvas size as a multiple of the lamp: room for the bloom (3.2 radii). */
const BOX = 3.3;
const LIME = hexRgb("#62E823");
const AMBER = hexRgb("#EAB308");

function moodFor(state: GLampState): GMood {
  if (state === "thinking") return "think";
  if (state === "happy" || state === "wake") return "happy";
  if (state === "alert") return "alert";
  return "calm";
}

/**
 * G drawn live: the same glass lamp as on the landing. It blinks, breathes,
 * looks toward the pointer, and shows its state through its eyes (thinking
 * narrows them, speaking draws a voice line, listening lights its orbit).
 * It only animates while on screen; with reduced motion it draws one still
 * frame. Decorative: callers give the button or region its accessible name.
 */
export function GLamp({
  size = 36,
  state = "idle",
  color,
  ring,
  surface,
  className = "",
}: {
  size?: number;
  state?: GLampState;
  /** Override the light colour (hex). Lime by default; amber when alert. */
  color?: string;
  /** Show the orbit ring; on by default while listening. */
  ring?: boolean;
  /** Draw for this surface instead of the site theme, for a page with its own fixed background. */
  surface?: "light" | "dark";
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  const { resolvedTheme } = useTheme();
  const light = surface ? surface === "light" : resolvedTheme !== "dark";
  const lightRef = useRef(light);
  const colorRef = useRef<Rgb>(color ? hexRgb(color) : state === "alert" ? AMBER : LIME);
  const ringRef = useRef(ring ?? state === "listening");

  useEffect(() => {
    stateRef.current = state;
    colorRef.current = color ? hexRgb(color) : state === "alert" ? AMBER : LIME;
    ringRef.current = ring ?? state === "listening";
    lightRef.current = light;
  }, [state, color, ring, light]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;

    // The bloom and orbit draw well outside the body, so the canvas is larger
    // than the lamp and the bloom fades out before the canvas edge.
    const box = size * BOX;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(box * dpr);
    el.height = Math.round(box * dpr);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = true;
    const look = { x: 0, y: 0 };
    let target = { x: 0, y: 0 };
    let blinkAt = performance.now() + 1800 + Math.random() * 2000;
    let col: Rgb = colorRef.current;
    let ringA = ringRef.current ? 1 : 0;
    const t0 = performance.now();

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      target = {
        x: Math.max(-1, Math.min(1, (e.clientX - cx) / 400)),
        y: Math.max(-1, Math.min(1, (e.clientY - cy) / 300)),
      };
    };

    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      const s = stateRef.current;
      look.x += (target.x - look.x) * 0.08;
      look.y += (target.y - look.y) * 0.08;
      col = mix(col, colorRef.current, 0.08);
      ringA += ((ringRef.current ? 1 : 0) - ringA) * 0.1;
      let blink = 0;
      if (now > blinkAt) {
        const p = (now - blinkAt) / 160;
        blink = p < 1 ? Math.sin(p * Math.PI) : 0;
        if (p >= 1) blinkAt = now + 2600 + Math.random() * 3200;
      }
      const thinking = s === "thinking";
      const r = box / 6.8;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, box, box);
      drawG(ctx, box / 2, box / 2 + (reduce ? 0 : Math.sin(t * 1.6) * r * 0.04), r, {
        color: col,
        lookX: thinking ? Math.sin(t * 1.3) * 0.6 : look.x,
        lookY: thinking ? -0.5 : look.y,
        blink,
        mood: moodFor(s),
        talk: s === "speaking" ? 0.6 + Math.sin(t * 7) * 0.3 : 0,
        t,
        squash: s === "wake" ? Math.sin(t * 14) * 0.25 : reduce ? 0 : Math.sin(t * 1.6) * 0.04,
        glow: s === "idle" ? 0.75 + Math.sin(t * 1.2) * 0.15 : 1,
        ring: ringA,
        tilt: thinking ? Math.sin(t * 1.1) * 0.08 : look.x * 0.06,
        light: lightRef.current,
      });
      if (!reduce && visible) raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was && !reduce) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    if (!reduce) window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [size]);

  const box = size * BOX;
  return (
    <span
      aria-hidden
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      data-g-state={state}
    >
      <canvas
        ref={canvas}
        className="pointer-events-none absolute"
        style={{ width: box, height: box, left: (size - box) / 2, top: (size - box) / 2 }}
      />
    </span>
  );
}
