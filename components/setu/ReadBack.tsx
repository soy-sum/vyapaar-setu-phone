"use client";

// Read-back (DESIGN.md §5, mockup design/ReadBack): "Setu read the final terms to both of you."
// Shown on the phone call screen once Setu reads the terms back, and kept after both said yes,
// when the पक्का stamp lands on the totals (motion 3). Display only: the answers come from the
// live card; the seller's Confirm is the same tap the card already sends.

import { useEffect, useRef } from "react";
import type { LiveCard } from "@/lib/deal/card";
import { formatINR } from "@/lib/deal/format";
import type { TurnRow } from "@/lib/finale/db";
import { LANGUAGES } from "@/lib/languages";
import { CheckSeal, Stamp } from "./parts";
import type { LiveData } from "./QuotationCard";

const nameOf = (code: string | null | undefined) => LANGUAGES.find((l) => l.code === code)?.name ?? "their language";
const nativeOf = (code: string | null | undefined) => LANGUAGES.find((l) => l.code === code)?.native ?? "";
const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

/** The words a party said since the read-back began (their yes, or their no), if any. */
export function wordsSinceReadBack(turns: TurnRow[], events: LiveData["events"], party: "seller" | "buyer"): { text: string; lang: string | null } | null {
  const started = [...events].reverse().find((e) => e.kind === "read_back_started")?.at;
  if (!started) return null;
  const since = Date.parse(started);
  const turn = [...turns].reverse().find((t) => t.speaker === party && t.visibility === "shared" && t.original_text && Date.parse(t.created_at) >= since);
  return turn ? { text: turn.original_text!, lang: turn.lang } : null;
}

export function gstRowLabel(totals: NonNullable<LiveCard["totals"]>): string {
  if (totals.gstType === "cgst_sgst") return `CGST + SGST${totals.gstRate !== null ? ` ${totals.gstRate / 2}% + ${totals.gstRate / 2}%` : ""}`;
  return `${totals.gstType === "igst" ? "IGST" : "GST"}${totals.gstRate !== null ? ` ${totals.gstRate}%` : ""}`;
}

function AnswerSlot({ who, answer, how, heard }: { who: string; answer: boolean | null; how: "seller" | "buyer"; heard: { text: string; lang: string | null } | null }) {
  const yes = answer === true;
  const word = answer === null ? "Waiting…" : !yes ? "Wants a change" : how === "seller" ? "Confirmed" : "Said yes";
  const sub = answer === null ? (how === "seller" ? "Say yes on the call, or tap Confirm" : "Setu is asking on the call")
    : heard ? null : how === "seller" && yes ? "Tapped on screen" : "On the call";
  return (
    <div className={`rounded-[14px] bg-surface p-3 ${yes ? "border-[1.5px] border-primary" : answer === false ? "border-[1.5px] border-danger" : "border-[1.5px] border-dashed border-border"}`}>
      <p className="text-[13px] text-ink-2">{who}</p>
      <p className={`mt-0.5 flex items-center gap-1.5 text-[16px] font-semibold ${answer === false ? "text-danger" : answer === null ? "text-ink-2" : ""}`}>
        {yes && <CheckSeal size={20} />}{word}
      </p>
      {sub && <p className="mt-0.5 text-[12px] text-ink-2">{sub}</p>}
      {heard && <p className="mt-0.5 text-[12px] text-ink-2">“<span lang={heard.lang ?? undefined}>{heard.text}</span>” on the call</p>}
    </div>
  );
}

export function ReadBack({ live, turns, seller, buyer, clock, ended, canConfirm, busy, onConfirm, onEnd, error }: {
  live: LiveData;
  turns: TurnRow[];
  seller: { language: string | null };
  buyer: { name: string; language: string; city?: string | null };
  clock: string;
  ended: boolean;
  canConfirm: boolean;
  busy: boolean;
  onConfirm: () => void;
  onEnd?: () => void;
  error: string | null;
}) {
  const { card } = live;
  const agreed = card.status === "agreed_on_call";
  const totals = card.totals;
  const buyerFirst = firstName(buyer.name);

  // Motion 3: a short buzz once, when both said yes.
  const buzzed = useRef(agreed);
  useEffect(() => {
    if (agreed && !buzzed.current) {
      buzzed.current = true;
      navigator.vibrate?.(30);
    }
  }, [agreed]);

  const row = (label: string, value: string | null) => value && (
    <div className="flex justify-between gap-3 text-[15px] leading-8"><span className="text-ink-2">{label}</span><span className="text-right">{value}</span></div>
  );
  const title = card.items.length === 1 ? card.items[0].label : `${card.items.length} items`;

  return (
    <div className="setu-app flex flex-1 flex-col bg-bg text-ink">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-border bg-surface px-4 pb-3 pt-3.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[18px] font-semibold leading-tight">{buyer.name}</p>
            <p className="text-[13px] text-ink-2">{buyer.city ? `${buyer.city} · ` : ""}<span lang={buyer.language}>{nativeOf(buyer.language) || nameOf(buyer.language)}</span></p>
          </div>
          <p className="text-[14px] tabular-nums text-ink-2">{clock}</p>
          {onEnd && !ended && <button type="button" className="h-10 rounded-full border-[1.5px] border-danger bg-surface px-3.5 text-[14px] font-semibold text-danger" onClick={onEnd}>End call</button>}
        </header>

        <div className="mx-4 mt-3 rounded-[14px] bg-ink px-3.5 py-3 text-white" aria-live="polite">
          <p className="text-[16px] font-semibold leading-tight">{agreed ? "Both of you said yes" : "Setu is reading the final terms to both of you"}</p>
          <p className="text-[13px] text-[#B9C0CA]">In {nameOf(seller.language)} to you, in {nameOf(buyer.language)} to {buyerFirst}</p>
        </div>

        <section aria-label="Quotation" className="relative mx-4 mt-3 overflow-hidden rounded-[16px] border border-border bg-surface tabular-nums">
          <div className="flex items-baseline justify-between gap-2 px-4 pb-2.5 pt-3.5">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-ink-2">Quotation</p>
              <p className="truncate text-[17px] font-semibold leading-snug">{title}</p>
            </div>
            <span className={`whitespace-nowrap rounded-[10px] px-2.5 py-0.5 text-[12px] font-semibold ${agreed ? "bg-primary text-white" : "border border-dashed border-primary text-primary"}`}>
              {agreed ? "Agreed on call" : "Reading back…"}
            </span>
          </div>
          <div className="border-t border-divider px-4 pb-3 pt-1.5">
            {card.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-3 text-[15px] leading-8">
                <span>{card.items.length > 1 && <span className="text-ink-2">{item.label} · </span>}{item.quantity.text ?? "—"} × {item.rate.text ?? "—"}</span>
                <span>{item.amount === null ? "—" : formatINR(item.amount)}</span>
              </div>
            ))}
            {row("Freight", card.terms.freight.text)}
            {row("Delivery", card.terms.delivery.text)}
            {row("Payment", card.terms.payment.text)}
            {totals && row(gstRowLabel(totals), totals.inclusive ? `${formatINR(totals.gst)} (included)` : formatINR(totals.gst))}
          </div>
          {totals && (
            <div className="flex items-baseline justify-between border-t border-divider bg-surface-2 px-4 py-3">
              <span className="text-[15px] font-semibold">Total</span>
              <span className="text-[30px] font-bold">{formatINR(totals.total)}</span>
            </div>
          )}
          {agreed && <Stamp className="absolute bottom-1.5 left-[82px]" />}
        </section>

        <div className="mx-4 mt-3 grid grid-cols-2 gap-2.5">
          <AnswerSlot who="You" how="seller" answer={card.readBack?.seller ?? null} heard={wordsSinceReadBack(turns, live.events, "seller")} />
          <AnswerSlot who={buyerFirst} how="buyer" answer={card.readBack?.buyer ?? null} heard={wordsSinceReadBack(turns, live.events, "buyer")} />
        </div>

        {error && <p role="alert" className="mx-4 mt-3 rounded-[10px] border border-danger bg-surface px-3 py-2 text-[14px] text-danger">{error}</p>}

        <div className="mx-4 mb-5 mt-3 rounded-[14px] border border-border bg-surface px-3.5 py-3">
          <p className="text-[13px] font-semibold text-ink-2">What happens next</p>
          {[
            `Deal summary goes to ${buyerFirst} on WhatsApp, in ${nameOf(buyer.language)}`,
            `${buyerFirst} replies 1 (or sends a voice note) to confirm the order in writing`,
            "You review the bill and send it",
          ].map((text, i) => (
            <div key={i} className="mt-2 flex items-start gap-2.5">
              <span aria-hidden className="grid size-[22px] shrink-0 place-items-center rounded-full bg-primary-tint text-[13px] font-bold text-primary">{i + 1}</span>
              <p className="text-[14px] leading-[1.45]">{text}</p>
            </div>
          ))}
        </div>

        <div className="flex-1" />
        {canConfirm && (
          <div className="sticky bottom-0 border-t border-border bg-surface px-4 pb-4 pt-3">
            <button type="button" className="min-h-[52px] w-full rounded-[12px] bg-primary px-5 text-[16px] font-semibold text-white disabled:opacity-60" disabled={busy} onClick={onConfirm}>
              {busy ? "Confirming…" : "Confirm: counts as your yes"}
            </button>
            <p className="mt-1 text-center text-[13px] text-ink-2">Or say yes on the call.</p>
          </div>
        )}
      </div>
    </div>
  );
}
