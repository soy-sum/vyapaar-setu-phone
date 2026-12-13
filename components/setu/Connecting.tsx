"use client";

// Connecting (DESIGN.md §5): while the phones ring. The mark draws itself once (motion 4), three
// steps say what Setu is doing, and the "Before you call" brief sits below so the wait is useful.
// Display only: the steps follow the call's own status.

import type { ReactNode } from "react";
import { SetuMark } from "./Logo";

type Step = { text: string; state: "done" | "now" | "todo" };

export function connectingSteps(status: string, buyer: string, app: boolean): Step[] {
  const order = app ? ["dialing_buyer", "opening"] : ["dialing_seller", "dialing_buyer", "opening"];
  const at = Math.max(0, order.indexOf(status));
  const texts: Record<string, string> = {
    dialing_seller: "Calling you…",
    dialing_buyer: `Calling ${buyer}…`,
    opening: `${buyer} is agreeing to go ahead…`,
  };
  return order.map((key, i) => ({ text: texts[key], state: i < at ? "done" : i === at ? "now" : "todo" }));
}

export function Connecting({ status, buyer, app, brief, onHide, onEnd }: { status: string; buyer: string; app: boolean; brief?: ReactNode; onHide: () => void; /** A call from the app can be cancelled here. */ onEnd?: () => void }) {
  const first = buyer.split(/\s+/)[0] ?? buyer;
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-call-bg text-white" role="region" aria-label="Connecting the call">
      <div className="mx-auto flex min-h-full max-w-[430px] flex-col px-4 pb-6 pt-4">
        <div className="flex justify-end">
          <button type="button" onClick={onHide} aria-label="Hide the call screen" className="grid size-11 place-items-center rounded-[10px] text-call-ink-2 hover:text-white">
            <svg viewBox="0 0 20 20" className="size-5" aria-hidden><path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
        <div className="mt-6 flex justify-center"><SetuMark size={64} light draw /></div>
        <ol className="mx-auto mt-8 grid gap-3" aria-live="polite">
          {connectingSteps(status, first, app).map((step) => (
            <li key={step.text} className={`flex items-center gap-3 text-[17px] ${step.state === "now" ? "font-semibold text-white" : step.state === "done" ? "text-call-ink-2" : "text-call-muted"}`}>
              <span aria-hidden className={`grid size-5 place-items-center rounded-full ${step.state === "done" ? "bg-call-accent" : step.state === "now" ? "border-2 border-call-accent" : "border-2 border-call-dash"}`}>
                {step.state === "done" && <svg width="12" height="12" viewBox="0 0 20 20"><path d="M5 10.5l3 3L15 7" fill="none" stroke="#0F1115" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                {step.state === "now" && <span className="size-2 rounded-full bg-call-accent" />}
              </span>
              {step.text}
              <span className="sr-only">{step.state === "done" ? " (done)" : step.state === "now" ? " (now)" : ""}</span>
            </li>
          ))}
        </ol>
        {brief && <div className="mt-8">{brief}</div>}
        <div className="flex-1" />
        {onEnd && <button type="button" className="mt-6 min-h-12 w-full rounded-[14px] bg-end text-[16px] font-semibold text-white" onClick={onEnd}>Cancel call</button>}
      </div>
    </div>
  );
}
