/**
 * The maths behind G's flight inside the app (as in the approved demo): a
 * spring that carries G to a target, and where G perches on a heading or a
 * card. Pure, so it is unit-tested; GFlyer does the DOM work.
 */

export type Spring = { x: number; y: number; vx: number; vy: number };
export type Box = { left: number; right: number; top: number; bottom: number };
export type Viewport = { W: number; H: number; r: number; rtl: boolean; wide: boolean };

/** One step of a damped spring toward the target (the demo's k=80, d=12.5). */
export function springStep(s: Spring, target: { x: number; y: number }, dt: number): Spring {
  const k = 80;
  const d = 12.5;
  const vx = s.vx + ((target.x - s.x) * k - s.vx * d) * dt;
  const vy = s.vy + ((target.y - s.y) * k - s.vy * d) * dt;
  return { x: s.x + vx * dt, y: s.y + vy * dt, vx, vy };
}

/** Keep G inside the screen and clear of the phone tab bar. */
function clamp(p: { x: number; y: number }, v: Viewport) {
  const bottom = v.H - v.r - 8 - (v.wide ? 0 : 88);
  return {
    x: Math.min(Math.max(p.x, v.r + 8), v.W - v.r - 8),
    y: Math.min(Math.max(p.y, v.r + 8), bottom),
  };
}

/**
 * Where G perches. Beside a heading: just after the last line of its text,
 * or above the end of that line when there is no room beside it. On a card:
 * sitting on the card's top border near its far corner, so it never covers
 * the card's own buttons, which sit inside the padding.
 */
export function perch(kind: "heading" | "card", box: Box, text: Box | null, v: Viewport) {
  const { r, rtl, W } = v;
  if (kind === "heading") {
    const line = text ?? box;
    const besideX = rtl ? line.left - r - 14 : line.right + r + 14;
    const fits = rtl ? besideX - r >= 8 : besideX + r <= W - 8;
    if (fits) return clamp({ x: besideX, y: (line.top + line.bottom) / 2 }, v);
    return clamp({ x: rtl ? line.left + r : line.right - r, y: line.top - r - 6 }, v);
  }
  return clamp({ x: rtl ? box.left + 44 : box.right - 44, y: box.top }, v);
}
