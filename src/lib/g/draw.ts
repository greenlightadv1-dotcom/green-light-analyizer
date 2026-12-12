/**
 * G, the Green Light guide: a dark glass lamp with a lit visor. The eyes are
 * the light and the colour is the signal. Drawing only, on a 2D canvas; the
 * landing (public/landing/engine.js) draws the same character.
 */
/* Ported as-is from the approved landing demo; kept plain to match it. */

export type Rgb = [number, number, number];
export type GMood = "calm" | "happy" | "think" | "worried" | "alert";
export type GDrawState = {
  color: Rgb;
  lookX?: number;
  lookY?: number;
  blink?: number;
  mood?: GMood;
  talk?: number;
  t?: number;
  squash?: number;
  glow?: number;
  ring?: number;
  tilt?: number;
  light?: boolean;
};

export function hexRgb(h: string): Rgb { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function mix(a: Rgb, b: Rgb, t: number): Rgb { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export function rgba(c: Rgb, a: number): string { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }
const SIG = ['#62E823', '#EAB308', '#E5484D'];
const W: Rgb = [255, 255, 255];

function capsule(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  const rr = Math.min(w, h) / 2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cx - w / 2, cy - h / 2, w, h, rr); else ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, 7);
}

// s: {color:[r,g,b], lookX, lookY (-1..1), blink 0..1, mood 'calm'|'happy'|'think'|'worried'|'alert',
//     talk 0..1, t seconds, squash -1..1, glow 0..1, ring 0..1, tilt radians, light 'dark'|'light' page}
export function drawG(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, s: GDrawState) {
  const c = s.color, t = s.t || 0, glow = s.glow == null ? 1 : s.glow;
  const hot = mix(c, W, 0.55);
  ctx.save();
  ctx.translate(x, y);
  // bloom behind
  ctx.globalCompositeOperation = s.light ? 'source-over' : 'lighter';
  let g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 3.2);
  g.addColorStop(0, rgba(c, (s.light ? 0.28 : 0.38) * glow)); g.addColorStop(0.4, rgba(c, 0.1 * glow)); g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 3.2, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // orbits
  const ra = s.ring || 0;
  if (ra > 0.01) {
    ctx.lineWidth = Math.max(1, r * 0.018);
    ctx.strokeStyle = s.light ? 'rgba(15,59,44,' + 0.25 * ra + ')' : 'rgba(255,255,255,' + 0.2 * ra + ')';
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, 7); ctx.stroke();
    ctx.setLineDash([r * 0.05, r * 0.09]);
    ctx.beginPath(); ctx.arc(0, 0, r * 2.15, t * 0.2, t * 0.2 + 6.28); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 3; i++) {
      const a = t * 0.55 + i * 2.094;
      ctx.globalAlpha = ra; ctx.fillStyle = SIG[i];
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, r * 0.065, 0, 7); ctx.fill();
      ctx.globalAlpha = ra * 0.35;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, r * 0.16, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // shell (dark glass housing)
  const sq = s.squash || 0;
  ctx.rotate(s.tilt || 0);
  ctx.scale(1 + sq * 0.1, 1 - sq * 0.09);
  g = ctx.createRadialGradient(-r * 0.3, -r * 0.45, r * 0.1, 0, 0, r * 1.02);
  g.addColorStop(0, '#2E4A3D'); g.addColorStop(0.45, '#12241B'); g.addColorStop(1, '#050C08');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  // coloured rim light (bottom-right), the signal reflected on the glass
  g = ctx.createRadialGradient(r * 0.45, r * 0.55, r * 0.2, r * 0.3, r * 0.4, r * 1.1);
  g.addColorStop(0, rgba(c, 0.55)); g.addColorStop(1, rgba(c, 0));
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.clip();
  ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  ctx.lineWidth = r * 0.035; ctx.strokeStyle = rgba(hot, 0.7);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.985, 0.05 * Math.PI, 0.7 * Math.PI); ctx.stroke();
  ctx.lineWidth = r * 0.02; ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.985, 1.05 * Math.PI, 1.55 * Math.PI); ctx.stroke();
  // visor (face screen), follows the gaze a little
  const lx = (s.lookX || 0) * r * 0.14, ly = (s.lookY || 0) * r * 0.1;
  const vx = lx * 0.6, vy = -r * 0.02 + ly * 0.6;
  g = ctx.createLinearGradient(0, vy - r * 0.42, 0, vy + r * 0.42);
  g.addColorStop(0, '#020604'); g.addColorStop(1, '#0B1A12');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(vx, vy, r * 0.72, r * 0.46, 0, 0, 7); ctx.fill();
  ctx.lineWidth = r * 0.02; ctx.strokeStyle = rgba(c, 0.35);
  ctx.beginPath(); ctx.ellipse(vx, vy, r * 0.72, r * 0.46, 0, 0, 7); ctx.stroke();
  // eyes: light
  const mood = s.mood || 'calm', bl = Math.min(1, Math.max(0, s.blink || 0));
  const ex = r * 0.27, ey = vy - r * 0.04 + ly * 0.6;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(vx, vy, r * 0.7, r * 0.44, 0, 0, 7); ctx.clip();
  ctx.shadowColor = rgba(c, 1); ctx.shadowBlur = r * 0.35;
  ctx.fillStyle = rgba(hot, 1); ctx.strokeStyle = rgba(hot, 1); ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const cx = side * ex + lx;
    if (mood === 'happy') {
      ctx.lineWidth = r * 0.085;
      ctx.beginPath(); ctx.arc(cx, ey + r * 0.07, r * 0.11, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    } else {
      let w = r * 0.15, h = r * 0.3;
      if (mood === 'alert') { w *= 1.15; h *= 1.05; }
      if (mood === 'think') { h *= 0.55; }
      h = Math.max(r * 0.03, h * (1 - bl));
      if (mood === 'worried') {
        ctx.save(); ctx.translate(cx, ey); ctx.rotate(side * -0.28); capsule(ctx, 0, 0, w, h); ctx.fill(); ctx.restore();
      } else if (mood === 'alert') {
        ctx.save(); ctx.translate(cx, ey + r * 0.02); ctx.rotate(side * 0.38); capsule(ctx, 0, 0, w * 1.05, h * 0.62); ctx.fill(); ctx.restore();
      } else {
        capsule(ctx, cx, ey - (mood === 'think' ? r * 0.05 : 0), w, h); ctx.fill();
      }
    }
  }
  // voice line when talking
  const talk = s.talk || 0;
  if (talk > 0.02) {
    ctx.lineWidth = r * 0.035; ctx.beginPath();
    const n = 9, span = r * 0.36, by = ey + r * 0.26;
    for (let i = 0; i <= n; i++) {
      const px = lx - span / 2 + (span * i) / n;
      const amp = Math.sin(i / n * Math.PI) * talk * r * 0.07 * Math.sin(t * 22 + i * 1.7);
      if (i) ctx.lineTo(px, by + amp); else ctx.moveTo(px, by + amp);
    }
    ctx.stroke();
  } else if (mood === 'happy') {
    ctx.lineWidth = r * 0.04; ctx.beginPath(); ctx.arc(lx, ey + r * 0.12, r * 0.09, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  }
  ctx.restore();
  // glass specular on top
  g = ctx.createLinearGradient(0, -r, 0, -r * 0.2);
  g.addColorStop(0, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(-r * 0.05, -r * 0.6, r * 0.62, r * 0.3, -0.15, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.beginPath(); ctx.ellipse(-r * 0.48, -r * 0.5, r * 0.07, r * 0.035, -0.7, 0, 7); ctx.fill();
  ctx.restore();
}
