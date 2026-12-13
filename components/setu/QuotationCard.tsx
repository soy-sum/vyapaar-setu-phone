"use client";

// The live quotation card (SPEC-phone-calls 14.6): the main element of a live call. It fills
// as the deal is agreed; the seller can Skip a term still to agree, and tap Confirm at the
// read-back instead of saying yes. Seller's app only: the private strip has her floors.

import { useState } from "react";
import type { CardEvent, CardFigure, LiveCard } from "@/lib/deal/card";
import { floorGapText } from "@/lib/deal/card";
import { formatINR } from "@/lib/deal/format";
import { api, problem } from "@/lib/finale/client";
import { PRIMARY } from "../Icons";
import { CheckSeal, PrivateStrip, Stamp, StatusPill } from "./parts";
import { changeVerb, splitFigure } from "@/lib/deal/planks";
import type { TurnRow } from "@/lib/finale/db";
import { ErrorLine } from "./SetuShell";

export interface LiveData {
  card: LiveCard;
  talk: { phase: string; speaker: "seller" | "buyer" | null; waitingFor: "seller" | "buyer" | null };
  events: (CardEvent & { at: string })[];
  at: string;
}

const STATUS: Record<LiveCard["status"], string> = {
  drafting: "Drafting",
  reading_back: "Reading back…",
  agreed_on_call: "Agreed on call",
};

const OPENING = ["idle", "dialing_seller", "dialing_buyer", "buyer_language", "buyer_consent", "buyer_opening"];

/** One line on who has the floor and what Setu is doing (no system words). */
export function talkLine(talk: LiveData["talk"], buyer: string, ended: boolean): string {
  if (ended) return "The call has ended.";
  if (OPENING.includes(talk.phase)) return `Setu is greeting ${buyer} and asking to go ahead…`;
  if (talk.phase === "interpreting") return talk.speaker === "buyer" ? `${buyer} spoke · Setu is translating…` : "You spoke · Setu is translating…";
  if (talk.phase === "speaking") return talk.speaker === "buyer" ? `Setu is passing on what ${buyer} said…` : "Setu is passing on what you said…";
  if (talk.phase === "ending") return "Setu is saying goodbye…";
  if (talk.waitingFor === "buyer") return `Waiting for ${buyer} to answer`;
  if (talk.waitingFor === "seller") return "Setu asked you: answer when ready";
  return "Speak when ready";
}

function Slot({ who, answer }: { who: string; answer: boolean | null }) {
  const tone = answer === true ? "border-primary" : answer === false ? "border-danger text-danger" : "border-dashed border-border text-ink-2";
  return (
    <div className={`flex-1 rounded-[14px] border-[1.5px] bg-surface p-3 ${tone}`}>
      <p className="text-[13px] text-ink-2">{who}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[16px] font-semibold">{answer === true && <CheckSeal size={20} />}{answer === true ? "Said yes" : answer === false ? "Wants a change" : "Waiting…"}</p>
    </div>
  );
}

/**
 * A product Setu could not match (13 Dec): the call went on; the seller says which of her products
 * it is, or keeps it as said. The read-back waits for this.
 */
function PickProduct({ said, choices, busy, onPick }: {
  said: string;
  choices: LiveCard["choices"];
  busy: boolean;
  onPick: (choice: { product: string; sizeMm: number } | { keep: true }) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <div className="mt-2 rounded-[14px] border border-private-border bg-private-bg px-3 py-2 text-private-ink">
      <p className="text-sm font-semibold">Which product is “{said}”? The call goes on; pick it before the deal is closed.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <select aria-label={`Product for ${said}`} className="min-h-11 flex-1 rounded-[10px] border border-line bg-surface px-2 text-ink" value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="">Choose from your products…</option>
          {choices.map((c) => <option key={c.label} value={c.label}>{c.label}</option>)}
        </select>
        <button
          type="button"
          className="min-h-11 rounded-[10px] bg-seller px-3 font-semibold text-white disabled:opacity-50"
          disabled={busy || !value}
          onClick={() => {
            const c = choices.find((entry) => entry.label === value);
            if (c) onPick({ product: c.product, sizeMm: c.sizeMm });
          }}
        >
          {busy ? "Saving…" : "Use this"}
        </button>
      </div>
      <button type="button" className="mt-1 min-h-11 text-sm underline disabled:opacity-50" disabled={busy} onClick={() => onPick({ keep: true })}>
        Keep “{said}” as said (not in my product list)
      </button>
    </div>
  );
}

/** One term: label, the value (dashed while confirming), and its seal or "confirming…". */
function TermRow({ label, figure, by, last, note }: { label: string; figure: CardFigure; by: (party: "seller" | "buyer") => string; last?: boolean; note?: string | null }) {
  return (
    <div className={`flex items-center gap-2 py-[9px] ${last ? "" : "border-b border-dashed border-border"}`}>
      <dt className="w-[84px] shrink-0 text-[13px] text-ink-2">{label}</dt>
      <dd className="min-w-0 flex-1 text-[15px]">
        {figure.changed && figure.text && <s className="mr-1.5 text-ink-2">{figure.changed.from}</s>}
        {figure.text === null
          ? <span className="text-ink-2">{figure.state === "checking" ? "Setu is checking…" : "—"}</span>
          : <span className={figure.state === "confirming" ? "rounded-[6px] border-[1.5px] border-dashed border-primary px-1.5 py-px" : figure.state === "checking" ? "rounded-[6px] border border-dashed border-private-border bg-private-bg px-1.5 text-private-ink" : ""}>{figure.text}</span>}
        {figure.changed && figure.text && <span className="block text-[12px] text-ink-2">{changeVerb(figure.changed.from, figure.text)} by {by(figure.changed.by)}</span>}
        {note && <span className="block text-[12px] text-ink-2">{note}</span>}
      </dd>
      {figure.text !== null && (figure.state === "confirmed" ? <CheckSeal /> : figure.state === "confirming" ? <span className="text-[12px] font-semibold text-primary">confirming…</span> : figure.state === "checking" ? <span className="text-[12px] text-private-ink">checking…</span> : null)}
    </div>
  );
}

/** A value inside the big item line: plain once checked, dashed while confirming. */
function Inline({ figure, text }: { figure: CardFigure; text: string }) {
  if (figure.state === "confirming") return <span className="rounded-[6px] border-[1.5px] border-dashed border-primary px-1">{text}</span>;
  if (figure.state === "checking") return <span className="rounded-[6px] border border-dashed border-private-border bg-private-bg px-1 text-private-ink">{text}</span>;
  return <>{text}</>;
}

export function QuotationCard({
  live, callId, buyer, ended, turns = [], sellerLanguage,
}: {
  live: LiveData;
  callId: string;
  buyer: { name: string; city?: string | null; language: string };
  ended: boolean;
  /** The conversation, for its last two lines. */
  turns?: TurnRow[];
  sellerLanguage?: string | null;
}) {
  const { card } = live;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const first = buyer.name.split(/\s+/)[0] ?? buyer.name;
  const by = (party: "seller" | "buyer") => (party === "seller" ? "you" : first);
  const status = STATUS[card.status];

  const tap = async (key: string, body: { kind: "confirm"; version?: number } | { kind: "skip"; term: string } | { kind: "pick"; lineId: string; product?: string; sizeMm?: number; keep?: boolean }) => {
    setBusy(key);
    setError(null);
    const result = await api(`/calls/${callId}/tap`, { method: "POST", body });
    if (!result.ok) setError(problem(result));
    setBusy(null);
  };

  const canConfirm = !ended && card.status === "reading_back" && card.readBack?.seller === null;
  const totals = card.totals;
  const gstLabel = !totals ? "GST"
    : totals.gstType === "cgst_sgst" ? `CGST + SGST${totals.gstRate !== null ? ` ${totals.gstRate / 2}% + ${totals.gstRate / 2}%` : ""}`
      : `${totals.gstType === "igst" ? "IGST" : "GST"}${totals.gstRate !== null ? ` ${totals.gstRate}%` : ""}`;
  const title = card.items.length === 0 ? "Nothing agreed yet" : card.items.length > 1 ? `${card.items.length} items` : card.items[0].label === "—" ? "Product not named yet" : card.items[0].label;
  const lastTwo = turns.filter((t) => t.visibility === "shared" && t.original_text && (t.speaker === "seller" || t.speaker === "buyer")).slice(-2);

  return (
    <div className="grid gap-3 tabular-nums">
      {/* Who has the floor */}
      <div className="flex items-center gap-3 rounded-[14px] bg-ink px-3.5 py-3 text-white" aria-live="polite">
        <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden className="shrink-0"><g stroke="#B3A6FF" strokeWidth="3" strokeLinecap="round"><line x1="3" y1="6" x2="3" y2="12" /><line x1="9" y1="2" x2="9" y2="16" /><line x1="15" y1="5" x2="15" y2="13" /><line x1="21" y1="8" x2="21" y2="10" /></g></svg>
        <p className="text-[15px] font-semibold leading-snug">{talkLine(live.talk, first, ended)}</p>
      </div>

      <section className="relative overflow-hidden rounded-[16px] border border-border bg-surface" aria-live="polite" aria-label="Quotation">
        {/* 1. Header */}
        <div className="flex items-baseline justify-between gap-2 px-4 pb-2.5 pt-3.5">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold tracking-[0.02em] text-ink-2">Quotation · {buyer.name}{buyer.city ? `, ${buyer.city}` : ""}</p>
            <p className="truncate text-[17px] font-semibold leading-snug">{title}</p>
          </div>
          <StatusPill text={status} strong={card.status === "agreed_on_call"} />
        </div>

        {/* 2. Items */}
        {card.items.length === 0 ? (
          <p className="border-t border-divider px-4 py-3 text-ink-2">Items appear here as they are said.</p>
        ) : card.items.map((item) => {
          const rate = item.rate.text ? splitFigure(item.rate.text) : null;
          const checked = item.quantity.state === "confirmed" && item.rate.state === "confirmed";
          const changed = item.rate.changed ?? item.quantity.changed;
          const changedFigure = item.rate.changed ? item.rate : item.quantity;
          const pending = [item.quantity, item.rate].some((f) => f.state === "confirming") ? "confirming…" : [item.quantity, item.rate].some((f) => f.state === "checking") ? "Setu is checking…" : null;
          return (
            <div key={item.id} className="border-t border-divider px-4 pb-3.5 pt-2.5">
              {card.items.length > 1 && <p className="text-[13px] font-semibold text-ink-2">{item.label}</p>}
              <div className="flex flex-wrap items-center gap-x-2">
                {checked ? <CheckSeal size={20} /> : <span className="w-5" aria-hidden />}
                <p className="text-[22px] font-bold leading-tight">
                  <Inline figure={item.quantity} text={item.quantity.text ?? "—"} /> × <Inline figure={item.rate} text={rate?.figure ?? item.rate.text ?? "—"} />
                </p>
                {rate?.unit && <span className="text-[13px] text-ink-2">{rate.unit.replace(/^per /, "/ ")}</span>}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-3 pl-7">
                <p className="text-[13px] text-ink-2">
                  {changed && changedFigure.text ? <><s>{splitFigure(changed.from)?.figure ?? changed.from}</s> · {changeVerb(changed.from, changedFigure.text)} by {by(changed.by)}</> : pending ? <span className="font-semibold text-primary">{pending}</span> : null}
                </p>
                <p className="text-[15px] font-semibold">{item.amount === null ? "—" : formatINR(item.amount)}</p>
              </div>
              {item.unmatched && !ended && (
                <PickProduct
                  said={item.label}
                  choices={card.choices}
                  busy={busy === `pick-${item.id}`}
                  onPick={(choice) => tap(`pick-${item.id}`, { kind: "pick", lineId: item.id, ...choice })}
                />
              )}
            </div>
          );
        })}

        {/* 3. Terms */}
        <dl className="border-t border-divider px-4 py-1">
          <TermRow label="Freight" figure={card.terms.freight} by={by} />
          <TermRow label="Delivery" figure={card.terms.delivery} by={by} />
          <TermRow label="Payment" figure={card.terms.payment} by={by} note={card.terms.dueInDays !== null && card.terms.dueInDays > 0 ? `due ${card.terms.dueInDays} days after the bill` : null} />
          <TermRow label="GST" figure={card.terms.gst} by={by} />
          <TermRow label="Valid for" figure={{ text: `${card.terms.validityDays} days`, state: "empty" }} by={by} last />
        </dl>

        {/* 4. Totals */}
        {totals && (
          <div className="relative border-t border-divider bg-surface-2 px-4 pb-3.5 pt-2.5">
            <div className="flex justify-between text-[14px] leading-[1.7] text-ink-2"><span>Subtotal</span><span>{formatINR(totals.subtotal)}</span></div>
            <div className="flex justify-between gap-3 text-[14px] leading-[1.7] text-ink-2">
              <span>{gstLabel}{card.terms.gst.text === null ? " · if extra, not agreed yet" : ""}</span>
              <span>{totals.inclusive ? `${formatINR(totals.gst)} (included)` : formatINR(totals.gst)}</span>
            </div>
            <div className="mt-1 flex items-baseline justify-between"><span className="text-[15px] font-semibold">Total</span><span className="text-[30px] font-bold leading-[1.1]">{formatINR(totals.total)}</span></div>
            {totals.gstType === null && <p className="text-[12px] text-ink-2">IGST or CGST + SGST shows once both states are set.</p>}
            {card.status === "agreed_on_call" && <Stamp className="absolute bottom-2 left-[82px]" />}
          </div>
        )}

        {/* 5. Still to agree */}
        {card.stillToAgree.length > 0 && !ended && (
          <div className="border-t border-divider px-4 py-2.5">
            <p className="text-[13px] text-ink-2">Still to agree</p>
            <ul className="mt-1 grid gap-1">
              {card.stillToAgree.map((missing) => (
                <li key={missing.key} className="flex flex-wrap items-center gap-2">
                  <span className="rounded-[12px] border-[1.5px] border-dashed border-primary bg-surface px-2.5 py-0.5 text-[13px] font-semibold text-primary">{missing.label}</span>
                  <span className="text-[12px] text-ink-2">{missing.ask === "buyer" ? `Setu will ask ${first}` : "Setu will ask you"}</span>
                  <span className="flex-1" />
                  {missing.term && (
                    <button type="button" className="min-h-9 px-2.5 text-[13px] font-semibold text-primary disabled:opacity-60" disabled={busy !== null} onClick={() => tap(`skip-${missing.term}`, { kind: "skip", term: missing.term! })}>
                      {busy === `skip-${missing.term}` ? "Skipping…" : "Skip"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Read-back: the two answers */}
      {card.readBack && (
        <div>
          {card.status === "reading_back" && <p className="mb-2 font-semibold">Setu is reading the final terms to both of you…</p>}
          <div className="flex gap-2.5">
            <Slot who="You" answer={card.readBack.seller} />
            <Slot who={first} answer={card.readBack.buyer} />
          </div>
        </div>
      )}
      {card.status === "drafting" && card.readBack?.buyer === false && !ended && (
        <p className="text-sm text-ink-2">{first} wanted a change. Setu asked what to change.</p>
      )}

      {/* 6. Private strip */}
      {card.private.lines.some((line) => line.aboveFloor !== null || line.lastRate) && (
        <PrivateStrip>
          <ul className="space-y-0.5">
            {card.private.lines.map((line) => (
              <li key={line.id}>
                {card.private.lines.length > 1 && <span className="font-medium">{line.label}: </span>}
                {line.aboveFloor !== null && <span className={line.aboveFloor < 0 ? "font-bold text-danger" : ""}>{floorGapText(line.aboveFloor)}{line.floor !== null ? ` (${formatINR(line.floor)})` : ""}.</span>}
                {line.lastRate && <span>{line.aboveFloor !== null ? " " : ""}Last rate to {first}: {line.lastRate}.</span>}
              </li>
            ))}
          </ul>
        </PrivateStrip>
      )}

      <ErrorLine text={error} />

      {/* 7. The last two turns */}
      {lastTwo.length > 0 && (
        <section aria-label="Conversation">
          <h3 className="text-[13px] font-semibold text-ink-2">Last said</h3>
          <div className="mt-2 flex flex-col gap-2">
            {lastTwo.map((turn) => (
              <div key={turn.seq} className={`max-w-[80%] px-3 py-2 ${turn.speaker === "seller" ? "self-end rounded-[14px_14px_4px_14px] bg-primary-tint" : "self-start rounded-[14px_14px_14px_4px] border border-border bg-surface"}`}>
                <p lang={turn.lang ?? undefined} className="text-[15px] leading-[1.4]">{turn.original_text}</p>
                {turn.translated_text && <p lang={(turn.speaker === "seller" ? buyer.language : sellerLanguage) ?? undefined} className="text-[13px] leading-[1.4] text-ink-2">{turn.translated_text}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* One main action, pinned at the bottom on a phone */}
      {canConfirm && (
        <div className="sticky bottom-0 -mx-3 border-t border-border bg-surface px-3 pb-1 pt-3">
          <button type="button" className={`${PRIMARY} w-full text-lg`} disabled={busy !== null} onClick={() => tap("confirm", { kind: "confirm", version: card.version })}>
            {busy === "confirm" ? "Confirming…" : "Confirm: counts as your yes"}
          </button>
          <p className="mt-1 text-center text-[13px] text-ink-2">Or say yes on the call.</p>
        </div>
      )}
    </div>
  );
}
