"use client";

import { useId } from "react";
import { MARK_PATH, MARK_VIEWBOX } from "./logo-path";

const STOPS = {
  dark: [[0, "#312273"], [0.27, "#352474"], [0.5, "#62306B"], [0.6, "#BA4C4D"], [0.71, "#F1623A"], [1, "#F86338"]],
  light: [[0, "#B3A6FF"], [0.3, "#B3A6FF"], [0.5, "#C58AD0"], [0.6, "#E07A6A"], [0.71, "#F1623A"], [1, "#F86338"]],
} as const;

/** The Setu mark (the waveform), `size` px tall. Same drawing as public/brand/setu-mark.svg. */
export function SetuMark({ size = 28, light = false, className, draw = false }: { size?: number; light?: boolean; className?: string; /** Motion 4: the mark draws itself once. */ draw?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox={MARK_VIEWBOX} height={size} width={Math.round(size * (984 / 510))} aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="35" y1="0" x2="988" y2="0">
          {STOPS[light ? "light" : "dark"].map(([offset, color]) => <stop key={offset} offset={offset} stopColor={color} />)}
        </linearGradient>
      </defs>
      <path d={MARK_PATH} fill="none" stroke={`url(#${id})`} strokeWidth="22" strokeLinecap="round" {...(draw ? { pathLength: 1, strokeDasharray: 1, className: "animate-arch-draw" } : {})} />
    </svg>
  );
}

/** Mark + "Vyapaar Setu" wordmark. Clear space around it is at least the mark's height. */
export function SetuLogo({ size = 28, light = false }: { size?: number; light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5" aria-label="Vyapaar Setu">
      <SetuMark size={size} light={light} />
      <span
        aria-hidden="true"
        className={`font-bold leading-none tracking-tight ${light ? "text-white" : "text-ink"}`}
        style={{ fontSize: Math.round(size * 0.72) }}
      >
        Vyapaar <span className={light ? "text-call-accent" : "text-primary"}>Setu</span>
      </span>
    </span>
  );
}
