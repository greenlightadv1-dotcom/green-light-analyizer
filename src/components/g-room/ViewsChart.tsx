"use client";

import type { BandPoint } from "@/lib/g-room/core";

/**
 * "This video against your usual" (CLAUDE.md §54), drawn the way YouTube
 * Studio draws it: the latest video's cumulative views by day as a line, over
 * a grey band that is the middle half (25th–75th percentile) of the creator's
 * earlier videos of the same kind on the same day. Plain SVG, no chart
 * library. Always left-to-right, like a time axis, in both languages.
 */
export function ViewsChart({
  views,
  band,
  labels,
  format,
}: {
  views: number[];
  band: (BandPoint | null)[];
  labels: { usual: string; thisVideo: string; day: (d: number) => string };
  format: (n: number) => string;
}) {
  const days = Math.min(28, Math.max(7, views.length));
  const W = 640;
  const H = 230;
  const pad = { l: 8, r: 56, t: 14, b: 28 };
  const inBand = band.slice(0, days).filter((b): b is BandPoint => b !== null);
  const top = Math.max(1, ...views.slice(0, days), ...inBand.map((b) => b.high)) * 1.1;
  const x = (d: number) => pad.l + (days <= 1 ? 0 : (d / (days - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / top) * (H - pad.t - pad.b);

  const upper = inBand.map((b) => `${x(b.day).toFixed(1)},${y(b.high).toFixed(1)}`);
  const lower = [...inBand].reverse().map((b) => `${x(b.day).toFixed(1)},${y(b.low).toFixed(1)}`);
  const bandPath = inBand.length > 1 ? `M${upper.join("L")}L${lower.join("L")}Z` : null;
  const shown = views.slice(0, days);
  const line = shown.length > 1 ? `M${shown.map((v, d) => `${x(d).toFixed(1)},${y(v).toFixed(1)}`).join("L")}` : null;
  const last = shown.length - 1;
  const ticks = [0, Math.floor((days - 1) / 2), days - 1].filter((v, i, a) => a.indexOf(v) === i);
  const grid = [0.25, 0.5, 0.75, 1].map((f) => top * f);

  return (
    <figure dir="ltr" className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${labels.thisVideo}: ${shown.length ? format(shown[last]) : "0"}`}>
        {grid.map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} className="stroke-line" strokeDasharray="3 4" />
            <text x={W - pad.r + 6} y={y(g) + 4} className="fill-fg-subtle text-[11px]">{format(g)}</text>
          </g>
        ))}
        {bandPath ? <path d={bandPath} className="fill-fg-subtle/25" /> : null}
        {line ? <path d={line} fill="none" className="stroke-accent" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" /> : null}
        {shown.map((v, d) => (
          <circle key={d} cx={x(d)} cy={y(v)} r={d === last ? 5 : 2.5} className={d === last ? "fill-accent" : "fill-accent/70"}>
            <title>{`${labels.day(d + 1)}: ${format(v)}${band[d] ? ` · ${labels.usual} ${format(band[d]!.low)}–${format(band[d]!.high)}` : ""}`}</title>
          </circle>
        ))}
        {ticks.map((d) => (
          <text key={d} x={x(d)} y={H - 8} textAnchor={d === 0 ? "start" : d === days - 1 ? "end" : "middle"} className="fill-fg-muted text-[11px]">
            {labels.day(d + 1)}
          </text>
        ))}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center gap-4 text-xs text-fg-muted" dir="auto">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-1 w-5 rounded-full bg-accent" aria-hidden /> {labels.thisVideo}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-5 rounded bg-fg-subtle/25" aria-hidden /> {labels.usual}
        </span>
      </figcaption>
    </figure>
  );
}
