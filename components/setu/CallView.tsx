"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatINR } from "@/lib/deal/format";
import { renderTerm, renderValue } from "@/lib/deal/lines";
import type { FieldValue, Price, Quantity } from "@/lib/deal/types";
import { api, END_TEXT, isFinished, problem, STATUS_TEXT } from "@/lib/finale/client";
import type { CallRow, TurnRow } from "@/lib/finale/db";
import { FileIcon } from "../Icons";
import { PrivateStrip, StatusPill } from "./parts";
import { CARD, ErrorLine } from "./SetuShell";
import { QuotationCard, type LiveData } from "./QuotationCard";
import { BehindTheCall } from "./BehindTheCall";
import type { TurnTrace } from "@/lib/finale/trace";
import { LiveCall, type AppControls } from "./LiveCall";
import { Connecting } from "./Connecting";
import { QuotationShareFor } from "./QuotationShare";
import type { ReactNode } from "react";

interface CallData {
  call: CallRow & { final_terms: unknown; quotation: unknown; buyer: { id: string; name: string; language: string; city?: string | null } | null; deal?: { id: string; title: string; status: string } };
  turns: TurnRow[];
  /** "Behind the call": each turn's trace (seller only). */
  traces?: TurnTrace[];
  links: Record<string, string>;
}

interface FinalTerms {
  phase: string;
  lines: { product: string | null; sizeMm: number | null; quantity: Quantity | null; price: Price | null }[];
  terms: { creditDays: number | null; freightPaidBy: string | null; deliveryDays: number | null; gst: string | null };
  totals: { subtotal: number; gst: number; total: number } | null;
}

interface QuotationInfo {
  number: string;
  total: number;
  whatsapp: Record<"seller" | "buyer", { ok: boolean; error?: string }>;
}


const WA_TEXT: Record<string, string> = {
  WHATSAPP_NOT_SET: "WhatsApp not set",
  NO_PHONE: "no phone number",
  NOT_SENT: "WhatsApp not set or not delivered",
};

function waStatus(result: { ok: boolean; error?: string } | undefined) {
  if (!result) return "—";
  if (result.ok) return "sent on WhatsApp";
  const error = result.error ?? "";
  if (error.endsWith("_131047")) return "not sent: needs an approved WhatsApp template (24-hour window)";
  return `not sent (${WA_TEXT[error] ?? error})`;
}

/** A call's live transcript (polled every second until it ends), final terms and quotation. */
export function CallView({ callId, sellerName = "You", sellerLanguage = null, sellerPlace = null, app, brief }: { callId: string; sellerName?: string; sellerLanguage?: string | null; sellerPlace?: string | null; app?: AppControls; /** "Before you call", shown while the phones ring. */ brief?: ReactNode }) {
  const [data, setData] = useState<CallData | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** "Behind the call": off by default. */
  const [behind, setBehind] = useState(false);
  /** The dark full-screen call view; the seller can minimise it to the page. */
  const [full, setFull] = useState(true);
  const turns = useRef<TurnRow[]>([]);
  const end = useRef<HTMLLIElement>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    turns.current = [];
    const poll = async () => {
      const after = turns.current.at(-1)?.seq ?? 0;
      const result = await api<CallData>(`/calls/${callId}?after=${after}`);
      if (stop) return;
      if (result.ok) {
        turns.current = [...turns.current, ...result.data.turns.filter((t) => t.seq > after)];
        setData({ ...result.data, turns: turns.current });
        setError(null);
        // Quotation links appear a little after the call ends, so look once more.
        const done = isFinished(result.data.call.status) && (result.data.call.status !== "confirmed" || result.data.call.quotation);
        if (!done) timer = setTimeout(poll, 1000);
      } else {
        setError(problem(result));
        timer = setTimeout(poll, 3000);
      }
    };
    void poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [callId]);

  const count = data?.turns.length ?? 0;
  // Braces matter: newer browsers return a Promise from scrollIntoView, and an effect that
  // returns one crashes React, which once ended a live app call (9 Dec 2026).
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [count]);

  if (!data) return <section className={CARD}><p className="text-ink-2">Loading the call…</p><ErrorLine text={error} /></section>;
  const { call } = data;
  const buyerName = call.buyer?.name ?? "Buyer";
  const terms = call.final_terms as FinalTerms | null;
  const quotation = call.quotation as QuotationInfo | null;
  const who = (turn: TurnRow) => (turn.speaker === "seller" ? sellerName : turn.speaker === "buyer" ? buyerName : "Setu");
  const live = call.live as LiveData | null | undefined;

  const transcript = (
      <section className={CARD} aria-live="polite">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-[17px] font-semibold">{isFinished(call.status) ? "What was said" : "Live transcript"}</h2>
          <StatusPill text={STATUS_TEXT[call.status] ?? call.status} strong={call.status === "confirmed"} tone={call.status === "not_confirmed" ? "private" : undefined} />
          {call.end_reason && <span className="text-sm text-ink-2">{END_TEXT[call.end_reason] ?? call.end_reason}</span>}
        </div>
        <ErrorLine text={error} />
        {data.turns.length === 0 && <p className="mt-4 text-ink-2">{isFinished(call.status) ? "Nothing was said in this call." : "Waiting for the first words…"}</p>}
        <ol className="mt-4 flex flex-col gap-2.5">
          {data.turns.map((turn) =>
            turn.visibility === "seller_only" ? (
              <li key={turn.seq}>
                <PrivateStrip title="Setu, to you only"><p lang={turn.lang ?? undefined}>{turn.original_text}</p></PrivateStrip>
              </li>
            ) : (
              <li key={turn.seq} className={`max-w-[85%] px-3.5 py-2.5 ${turn.speaker === "seller" ? "ml-auto rounded-[14px_14px_4px_14px] bg-primary-tint" : "mr-auto rounded-[14px_14px_14px_4px] border border-border bg-surface"}`}>
                <p className="text-[12px] font-semibold text-ink-2">{who(turn)}</p>
                <p lang={turn.lang ?? undefined} className="text-[16px] leading-snug">{turn.original_text}</p>
                {turn.translated_text
                  ? <p className="mt-0.5 text-[14px] text-ink-2">{turn.translated_text}</p>
                  : <p className="mt-0.5 text-[13px] text-ink-2">Not passed on: Setu asked to check first.</p>}
              </li>
            ),
          )}
          <li ref={end} aria-hidden />
        </ol>
      </section>
  );

  // M6.3: with a live card, the card is the main element and the conversation sits beneath it.
  const toggle = (
    <label className="flex min-h-11 cursor-pointer items-center justify-end gap-2 text-sm font-semibold">
      <input type="checkbox" checked={behind} onChange={(e) => setBehind(e.target.checked)} className="size-5 accent-primary" />
      Behind the call
    </label>
  );
  const panel = behind ? <BehindTheCall traces={data.traces ?? []} names={{ seller: sellerName, buyer: buyerName }} /> : null;

  const card = live?.card ? <QuotationCard live={live} callId={call.id} buyer={{ name: buyerName, city: call.buyer?.city, language: call.buyer?.language ?? "" }} ended={isFinished(call.status) || call.ended_at !== null} turns={data.turns} sellerLanguage={sellerLanguage} /> : null;
  const running = !isFinished(call.status) && call.ended_at === null;

  // While the phones ring: the Connecting screen, with the brief below.
  if (running && full && ["dialing_seller", "dialing_buyer", "opening"].includes(call.status)) {
    return <Connecting status={call.status} buyer={buyerName} app={call.path === "app"} brief={brief} onHide={() => setFull(false)} onEnd={app?.onHangup} />;
  }

  if (live?.card && running && full) {
    return (
      <LiveCall
        callId={call.id}
        live={live}
        turns={data.turns}
        startedAt={call.started_at}
        ended={!running}
        seller={{ name: sellerName, language: sellerLanguage, place: sellerPlace }}
        buyer={{ name: buyerName, language: call.buyer?.language ?? "", city: call.buyer?.city }}
        app={app}
        behind={behind}
        onBehind={setBehind}
        panel={panel}
        sheet={card}
        onMinimise={() => setFull(false)}
      />
    );
  }

  if (live?.card) {
    return (
      <div className={`mx-auto grid gap-5 ${behind ? "max-w-6xl lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)] lg:items-start" : "max-w-xl"}`}>
        <div className="grid gap-5">
          {running && <button type="button" className="min-h-12 rounded-[12px] bg-call-bg px-4 font-semibold text-white" onClick={() => setFull(true)}>Back to the call screen</button>}
          {toggle}
          {dealLink()}
          {card}
          {quotationSection()}
          {transcript}
        </div>
        {panel && <div className="lg:sticky lg:top-4">{panel}</div>}
      </div>
    );
  }

  function dealLink() {
    if (!call.deal || !isFinished(call.status)) return null;
    return (
      <div className="grid gap-3">
        <QuotationShareFor dealId={call.deal.id} />
        <Link href={`/setu/deals/${call.deal.id}`} className={`${CARD} flex items-center justify-between gap-3 font-semibold`}>
          <span>Deal: {call.deal.title}<span className="block text-sm font-normal text-ink-2">Buyer&apos;s answer, status and the bill</span></span>
          <span aria-hidden>→</span>
        </Link>
      </div>
    );
  }

  function quotationSection() {
    if (!(quotation || call.status === "confirmed")) return null;
    return (
          <section className={CARD}>
            <h2 className="text-[17px] font-semibold">Quotation {quotation?.number ?? ""}</h2>
            {!quotation && <p className="mt-2 text-ink-2">Being prepared…</p>}
            {quotation && (
              <ul className="mt-3 space-y-2 text-sm">
                {(["seller", "buyer"] as const).map((leg) => (
                  <li key={leg} className="flex flex-wrap items-center gap-2">
                    <FileIcon />
                    {data!.links[leg]
                      ? <a className="font-semibold text-primary underline" href={data!.links[leg]} target="_blank" rel="noreferrer">{leg === "seller" ? "Your copy" : `${buyerName}'s copy`} (PDF)</a>
                      : <span className="font-semibold">{leg === "seller" ? "Your copy" : `${buyerName}'s copy`}</span>}
                    <span className="basis-full pl-6 text-ink-2">{waStatus(quotation.whatsapp?.[leg])}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="lg:col-span-2">{toggle}</div>
      {panel && <div className="lg:col-span-2">{panel}</div>}
      <div className="lg:col-span-2 empty:hidden">{dealLink()}</div>
      {transcript}

      <aside className="grid content-start gap-5">
        <section className={CARD}>
          <h2 className="text-[17px] font-semibold">Final terms</h2>
          {!terms || terms.lines.length === 0 ? (
            <p className="mt-2 text-ink-2">{isFinished(call.status) ? "No terms were agreed." : "Filled in when the call ends."}</p>
          ) : (
            <div className="mt-3 space-y-2 tabular-nums">
              {terms.lines.map((line, i) => (
                <div key={i}>
                  <p className="font-semibold">{line.product ?? "?"} {line.sizeMm ? `${line.sizeMm} mm` : ""}</p>
                  <p className="text-ink-2">
                    {line.quantity ? renderValue({ lineId: "", field: "quantity" }, line.quantity, "en-IN") : "—"} · {line.price ? renderValue({ lineId: "", field: "price" }, line.price, "en-IN") : "—"}
                  </p>
                </div>
              ))}
              {(["creditDays", "freightPaidBy", "deliveryDays"] as const).map((term) =>
                terms.terms[term] === null ? null : <p key={term}>{renderTerm(term, terms.terms[term] as FieldValue, "en-IN")}</p>,
              )}
              {terms.totals && (
                <dl className="mt-2 border-t border-line pt-2">
                  <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(terms.totals.subtotal)}</dd></div>
                  <div className="flex justify-between"><dt>GST</dt><dd>{formatINR(terms.totals.gst)}</dd></div>
                  <div className="flex items-baseline justify-between font-bold"><dt>Total</dt><dd className="text-[26px]">{formatINR(terms.totals.total)}</dd></div>
                </dl>
              )}
              <p><StatusPill text={terms.phase === "confirmed" ? "Confirmed by both" : "Not confirmed"} strong={terms.phase === "confirmed"} tone={terms.phase === "confirmed" ? undefined : "private"} /></p>
            </div>
          )}
        </section>
        {quotationSection()}
      </aside>
    </div>
  );
}
