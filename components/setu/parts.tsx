// Small design parts shared by the seller app (DESIGN.md §4): the check seal, the पक्का stamp,
// the private strip and the mini plank bar. Display only.

import type { ReactNode } from "react";
import { SetuMark } from "./Logo";

/** Filled indigo circle with a white tick: the engine checked this figure. */
export function CheckSeal({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden className={`shrink-0 ${className}`}>
      <circle cx="10" cy="10" r="9" className="fill-primary" />
      <path d="M6 10.5l2.6 2.6L14 7.6" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LockGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="shrink-0">
      <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/**
 * "पक्का · CONFIRMED": appears only when both sides said yes. It lands once (motion 3: scales
 * from 1.2 to 1.0 with a slight settle); reduced motion shows it still.
 */
export function Stamp({ className = "", dark = false }: { className?: string; dark?: boolean }) {
  return (
    <div
      role="img"
      aria-label="Confirmed by both"
      className={`pointer-events-none -rotate-[8deg] animate-stamp rounded-[8px] border-[3px] px-3 py-1 text-center ${dark ? "border-call-accent bg-call-bg/85 text-call-accent" : "border-primary bg-white/85 text-primary"} ${className}`}
    >
      <span lang="hi" className="block text-[24px] font-bold leading-[1.1]">पक्का</span>
      <span className="block text-[11px] font-bold tracking-[0.12em]">CONFIRMED</span>
    </div>
  );
}

/** Lock + "Only you see this" + the content, in the private colours. Never on anything the buyer sees. */
export function PrivateStrip({ children, title = "Only you see this", className = "" }: { children: ReactNode; title?: string; className?: string }) {
  return (
    <div className={`flex gap-2.5 rounded-[14px] border border-private-border bg-private-bg px-3 py-2.5 text-private-ink ${className}`}>
      <span className="mt-0.5"><LockGlyph size={18} /></span>
      <div className="min-w-0 flex-1 text-[14px] leading-[1.45]">
        <p className="font-semibold">{title}</p>
        <div>{children}</div>
      </div>
    </div>
  );
}

/** Six small segments (laid of 6), used instead of a plain status chip; the status word sits next to it. */
export function MiniPlanks({ laid, of = 6, label }: { laid: number; of?: number; label?: string }) {
  return (
    <span className="inline-flex items-center gap-[3px]" role="img" aria-label={label ?? `${laid} of ${of} planks laid`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={`h-1.5 w-3.5 rounded-[2px] ${i < laid ? "bg-primary" : "bg-border"}`} />
      ))}
    </span>
  );
}

/** A status word as a small pill: filled indigo once agreed, outlined otherwise. */
export function StatusPill({ text, strong = false, tone }: { text: string; strong?: boolean; tone?: "danger" | "paid" | "private" }) {
  const cls = tone === "danger" ? "border-danger text-danger bg-surface"
    : tone === "paid" ? "border-transparent bg-paid-bg text-paid"
      : tone === "private" ? "border-private-border bg-private-bg text-private-ink"
        : strong ? "border-transparent bg-primary text-white" : "border-border bg-surface text-ink-2";
  return <span className={`inline-flex items-center whitespace-nowrap rounded-[10px] border px-2.5 py-0.5 text-[12px] font-semibold ${cls}`}>{text}</span>;
}

/** Back arrow for page headers. */
export function BackGlyph() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>;
}

/** An empty list: the mark, muted (DESIGN.md §2, 48 px at 40%), and one line. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
      <span className="opacity-40"><SetuMark size={48} /></span>
      <p className="text-[14px] text-ink-2">{children}</p>
    </div>
  );
}
