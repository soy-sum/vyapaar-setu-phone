"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatINR } from "@/lib/deal/format";
import { AppCall, type AppCallView } from "@/lib/finale/app-call";
import { api, DEAL_STATUS_TEXT, dayText, END_TEXT, isFinished, problem, STATUS_TEXT } from "@/lib/finale/client";
import type { Buyer, Seller } from "@/lib/finale/db";
import { PRIMARY, SECONDARY } from "../Icons";
import { AppCallPanel } from "./AppCallPanel";
import { languageName, StateSelect } from "./BuyersPage";
import { gstType } from "@/lib/finale/gst";
import { CallView } from "./CallView";
import { Contained } from "./Contained";
import { CARD, ErrorLine, INPUT, LABEL, SetuShell } from "./SetuShell";
import type { BuyerBrief } from "@/lib/finale/brief";
import { LANGUAGES } from "@/lib/languages";
import { BeforeYouCall } from "./BeforeYouCall";
import { BackGlyph, Empty, MiniPlanks, PrivateStrip, StatusPill } from "./parts";

export interface CallListItem {
  id: string;
  buyer_id: string;
  buyer: string;
  status: string;
  end_reason: string | null;
  started_at: string;
  ended_at: string | null;
  total: number | null;
}

export function CallList({ calls, showBuyer }: { calls: CallListItem[]; showBuyer: boolean }) {
  if (calls.length === 0) return <Empty>No calls yet.</Empty>;
  return (
    <ul className="mt-1 divide-y divide-divider">
      {calls.map((call) => (
        <li key={call.id}>
          <Link href={`/setu/calls/${call.id}`} className="flex items-center gap-3 py-3 tabular-nums">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{showBuyer ? call.buyer : new Date(call.started_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
              <span className="block text-[13px] text-ink-2">
                {showBuyer && `${new Date(call.started_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`}
                {call.end_reason && call.end_reason !== "confirmed" ? `${showBuyer ? " · " : ""}${END_TEXT[call.end_reason] ?? call.end_reason}` : ""}
              </span>
            </span>
            {call.total !== null && <span className="font-semibold">{formatINR(call.total)}</span>}
            <StatusPill text={STATUS_TEXT[call.status] ?? call.status} strong={call.status === "confirmed"} tone={call.status === "not_confirmed" ? "private" : undefined} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * The buyer's city (default delivery place on a call) and state (IGST or CGST + SGST on bills),
 * shown with what they decide and editable here.
 */
function BuyerPlace({ buyer, sellerState, onSaved }: { buyer: Buyer; sellerState: string | null; onSaved: (b: Buyer) => void }) {
  const [editing, setEditing] = useState(false);
  const [city, setCity] = useState(buyer.city ?? "");
  const [state, setState] = useState(buyer.state ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const type = gstType(sellerState, buyer.state);
  const gstLine =
    type === "igst" ? `Bills: IGST (${sellerState} → ${buyer.state})`
      : type === "cgst_sgst" ? `Bills: CGST + SGST (both in ${buyer.state})`
        : !buyer.state ? "Set their state to choose IGST or CGST + SGST on bills."
          : "Set your own state in your profile to choose IGST or CGST + SGST.";

  if (!editing) {
    return (
      <div className="rounded-[16px] border border-border bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p><span className="font-semibold">{[buyer.city, buyer.state].filter(Boolean).join(", ") || "City and state not set"}</span></p>
          <button type="button" className={`${SECONDARY} min-h-9 px-3 py-1 text-sm`} onClick={() => { setCity(buyer.city ?? ""); setState(buyer.state ?? ""); setEditing(true); }}>Edit</button>
        </div>
        <p className="text-sm text-muted">{buyer.city ? `Setu delivers to ${buyer.city} unless they say otherwise. ` : ""}{gstLine}</p>
        {!sellerState && buyer.state && <Link href="/setu/profile" className="text-sm underline">Open your profile</Link>}
      </div>
    );
  }
  return (
    <form
      className="rounded-[16px] border border-primary bg-surface px-4 py-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        const result = await api<Buyer>(`/buyers/${buyer.id}`, { method: "PATCH", body: { city, state } });
        setBusy(false);
        if (!result.ok) return setError(problem(result));
        onSaved(result.data);
        setEditing(false);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className={LABEL} htmlFor="bp-city">City (default delivery place)</label><input id="bp-city" className={INPUT} value={city} onChange={(e) => setCity(e.target.value)} /></div>
        <div><label className={LABEL} htmlFor="bp-state">State (IGST or CGST + SGST)</label><StateSelect id="bp-state" value={state} onChange={setState} /></div>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="submit" className={PRIMARY} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        <button type="button" className={SECONDARY} disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
      </div>
      <p className="mt-2 text-sm text-muted">Bills not yet sent use the new state. Bills already sent stay as they are.</p>
      <ErrorLine text={error} />
    </form>
  );
}

interface BuyerDeals {
  deals: { id: string; title: string; status: string; total: number | null; dueDate: string | null; updatedAt: string; open: boolean; laid?: number }[];
  owed: number;
  lastRates: { label: string; rate: string }[];
  brief?: BuyerBrief;
  floors?: { label: string; floor: number; unit: string }[];
}

/** ₹4.1 L, ₹1.2 Cr: for the three numbers at the top. */
const compactINR = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(1).replace(/\.0$/, "")} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1).replace(/\.0$/, "")} L` : formatINR(n));
const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const nativeName = (code: string) => LANGUAGES.find((l) => l.code === code)?.native ?? languageName(code);

export function BuyerPage({ buyerId }: { buyerId: string }) {
  const [buyer, setBuyer] = useState<Buyer | null>(null);
  const [info, setInfo] = useState<BuyerDeals | null>(null);
  /** SPEC 14.4: a new deal, or continue an open one ("let me think", a change). */
  const [dealChoice, setDealChoice] = useState<string>("new");
  const [seller, setSeller] = useState<Seller | null>(null);
  const [calls, setCalls] = useState<CallListItem[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [b, s, c, d] = await Promise.all([
      api<Buyer[]>("/buyers"),
      api<Seller>("/profile"),
      api<CallListItem[]>(`/calls?buyerId=${encodeURIComponent(buyerId)}`),
      api<BuyerDeals>(`/buyers/${encodeURIComponent(buyerId)}`),
    ]);
    if (d.ok) setInfo(d.data);
    if (!b.ok) return setError(problem(b));
    setBuyer(b.data.find((x) => x.id === buyerId) ?? null);
    if (s.ok) setSeller(s.data);
    if (c.ok) {
      setCalls(c.data);
      // A call still going on (say, after a reload) is shown live.
      const running = c.data.find((call) => !isFinished(call.status));
      if (running) setActive((current) => current ?? running.id);
    }
  }, [buyerId]);
  useEffect(() => { void load(); }, [load]);

  // App-to-phone: this browser is the seller's side of the call.
  const appCall = useRef<AppCall | null>(null);
  const [appView, setAppView] = useState<AppCallView | null>(null);
  const appBusy = appView !== null && ["starting", "joining", "live"].includes(appView.status);
  useEffect(() => () => appCall.current?.hangup(), []);

  async function startAppCall() {
    setError(null);
    const call = new AppCall(setAppView);
    appCall.current = call;
    setAppView(call.view);
    // The microphone and sound are switched on inside this click, as browsers require.
    if (!(await call.prepare())) return;
    const r = await api<{ callId: string; join: string | null }>("/calls", { method: "POST", body: { buyerId, mode: "app", ...(dealChoice !== "new" ? { dealId: dealChoice } : {}) } });
    if (!r.ok || !r.data.join) {
      call.hangup();
      setAppView(null);
      setError(r.ok ? "The call server did not send a link to join." : problem(r));
      return;
    }
    setActive(r.data.callId);
    call.join(r.data.join);
    void load();
  }

  const openDeals = info?.deals.filter((deal) => deal.open) ?? [];
  const name = buyer?.name ?? "Buyer";
  const first = name.split(/\s+/)[0] ?? name;
  const brief = info?.brief;
  const briefCard = brief ? <BeforeYouCall brief={brief} buyer={name} /> : undefined;

  const startPhoneCall = async () => {
    setStarting(true);
    setError(null);
    const r = await api<{ callId: string }>("/calls", { method: "POST", body: { buyerId, ...(dealChoice !== "new" ? { dealId: dealChoice } : {}) } });
    setStarting(false);
    if (r.ok) { setActive(r.data.callId); void load(); } else setError(problem(r));
  };

  const hero = (
    <div className="flex items-center gap-2.5">
      <Link href="/setu/buyers" aria-label="Back to buyers" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-[10px] text-ink"><BackGlyph /></Link>
      <div aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-tint font-bold text-primary">{initialsOf(name)}</div>
      <div className="min-w-0">
        <h1 className="truncate text-[20px] font-semibold leading-tight">{name}</h1>
        {buyer && (
          <p className="text-[13px] text-ink-2">
            {[buyer.city, buyer.state].filter(Boolean).join(", ") || buyer.phone}{" · "}
            <span lang={buyer.language}>{nativeName(buyer.language)}</span>{buyer.language_confirmed && <span aria-label="confirmed on a call"> ✓</span>}
          </p>
        )}
      </div>
    </div>
  );

  const bottom = (
    <>
      <button
        type="button"
        disabled={starting || !buyer || appBusy}
        className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[12px] bg-primary px-4 text-[16px] font-semibold text-white disabled:opacity-50"
        onClick={() => void startPhoneCall()}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
        {starting ? "Starting…" : `Call ${first} · ${dealChoice === "new" ? "new deal" : "continue"}`}
      </button>
      <p className="mt-1 flex flex-wrap items-center justify-center gap-x-1 text-center text-[13px] text-ink-2">
        <span>Setu rings you first{seller?.phone ? ` (${seller.phone})` : ""}, then {first}. Or</span>
        <button type="button" className="min-h-9 font-semibold text-primary underline disabled:opacity-50" disabled={starting || !buyer || appBusy} onClick={() => void startAppCall()}>call from this browser</button>
      </p>
    </>
  );

  return (
    <SetuShell title={name} hero={hero} back={{ href: "/setu/buyers" }} bottom={bottom}>
      <div className="mx-auto grid max-w-xl gap-3">
        <ErrorLine text={error} />

        {brief && brief.deals > 0 && (
          <div className="grid grid-cols-3 gap-2 tabular-nums">
            <div className="rounded-[12px] border border-border bg-surface p-2.5"><p className="text-[18px] font-bold">{compactINR(brief.yearTotal)}</p><p className="text-[12px] text-ink-2">business this year</p></div>
            <div className="rounded-[12px] border border-border bg-surface p-2.5"><p className="text-[18px] font-bold">{brief.deals} deal{brief.deals === 1 ? "" : "s"}</p><p className="text-[12px] text-ink-2">{brief.since ? `since ${new Date(brief.since).toLocaleDateString("en-IN", { month: "long" })}` : "agreed"}</p></div>
            <div className="rounded-[12px] border border-border bg-surface p-2.5">
              <p className={`text-[18px] font-bold ${brief.lateDays ? "text-danger" : ""}`}>{brief.lateDays === null ? "—" : brief.lateDays === 0 ? "On time" : `${brief.lateDays} days`}</p>
              <p className="text-[12px] text-ink-2">{brief.lateDays ? "late, on average" : "payments"}</p>
            </div>
          </div>
        )}

        {briefCard}

        {((info?.floors?.length ?? 0) > 0 || (info?.lastRates.length ?? 0) > 0) && (
          <PrivateStrip>
            <ul className="tabular-nums">
              {info?.floors?.map((f) => <li key={`f-${f.label}`}>Your floor for {f.label}: <b>{formatINR(f.floor)} / {f.unit}</b></li>)}
              {info?.lastRates.map((r) => <li key={`r-${r.label}`}>Last rate to {first} for {r.label}: {r.rate}</li>)}
            </ul>
          </PrivateStrip>
        )}

        {appView && (
          <AppCallPanel
            view={appView}
            buyer={name}
            onMute={(muted) => appCall.current?.setMuted(muted)}
            onKey={(digit) => appCall.current?.press(digit)}
            onHangup={() => appCall.current?.hangup()}
          />
        )}
        {active && (
          <Contained key={active} label="The live transcript">
            <CallView
              callId={active}
              sellerName={seller?.name ?? "You"}
              sellerLanguage={seller?.language ?? null}
              sellerPlace={[seller?.business_name, seller?.city].filter(Boolean).join(", ") || null}
              brief={briefCard}
              app={appView && ["live", "joining", "starting"].includes(appView.status) ? { muted: appView.muted, onMute: (muted) => appCall.current?.setMuted(muted), onHangup: () => appCall.current?.hangup() } : undefined}
            />
          </Contained>
        )}

        {openDeals.length > 0 && (
          <fieldset className="rounded-[16px] border border-border bg-surface px-4 py-3">
            <legend className="sr-only">This call is for</legend>
            <p aria-hidden className="text-[13px] font-semibold text-ink-2">This call is for</p>
            <div className="mt-1.5 grid gap-2">
              {[{ id: "new", title: "A new deal" }, ...openDeals.slice(0, 2).map((deal) => ({ id: deal.id, title: `Continue “${deal.title}” · ${new Date(deal.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` }))].map((option) => (
                <label key={option.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border px-3 text-[15px] ${dealChoice === option.id ? "border-primary bg-primary-tint" : "border-border"}`}>
                  <input type="radio" name="deal-choice" className="accent-primary" checked={dealChoice === option.id} onChange={() => setDealChoice(option.id)} />
                  {option.title}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {info && (
          <section>
            <div className="flex items-baseline justify-between gap-2 px-1 pb-1.5">
              <h2 className="text-[13px] font-semibold text-ink-2">Deals</h2>
              {info.owed > 0 && <span className="text-[13px] font-semibold tabular-nums">Owes you {formatINR(info.owed)}</span>}
            </div>
            <div className="rounded-[16px] border border-border bg-surface">
              {info.deals.length === 0 && <p className="px-3.5 py-3 text-ink-2">No deals yet. A call starts one.</p>}
              <ul className="divide-y divide-divider">
                {info.deals.map((deal) => {
                  const status = DEAL_STATUS_TEXT[deal.status] ?? { text: deal.status, tone: "neutral" as const };
                  return (
                    <li key={deal.id}>
                      <Link href={`/setu/deals/${deal.id}`} className="flex items-center gap-3 px-3.5 py-3 tabular-nums">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold">{deal.title}{deal.total !== null ? ` · ${formatINR(deal.total)}` : ""}</span>
                          <span className="mt-0.5 flex items-center gap-2 text-[13px] text-ink-2">
                            {deal.laid !== undefined && <MiniPlanks laid={deal.laid} />}
                            {new Date(deal.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                            {deal.status === "bill_sent" && deal.dueDate ? ` · due ${dayText(deal.dueDate)}` : ""}
                          </span>
                        </span>
                        <StatusPill text={status.text} strong={deal.status === "agreed_on_call" || deal.status === "order_confirmed" || deal.status === "bill_sent" || deal.status === "summary_sent"} tone={deal.status === "paid" ? "paid" : deal.status === "changes_asked" ? "private" : undefined} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )}

        {buyer && <BuyerPlace buyer={buyer} sellerState={seller?.state ?? null} onSaved={setBuyer} />}

        <section className={`${CARD} p-4`}>
          <h2 className="text-[13px] font-semibold text-ink-2">Calls with {first}</h2>
          <CallList calls={calls} showBuyer={false} />
        </section>
      </div>
    </SetuShell>
  );
}

export function HistoryPage() {
  const [calls, setCalls] = useState<CallListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void api<CallListItem[]>("/calls").then((r) => (r.ok ? setCalls(r.data) : setError(problem(r))));
  }, []);
  return (
    <SetuShell title="Deals" subtitle="Every call, newest first. Open one for its deal.">
      <section className={CARD}>
        <ErrorLine text={error} />
        {calls && <CallList calls={calls} showBuyer />}
      </section>
    </SetuShell>
  );
}

export function CallPage({ callId }: { callId: string }) {
  const [sellerName, setSellerName] = useState("You");
  const [sellerLanguage, setSellerLanguage] = useState<string | null>(null);
  const [sellerPlace, setSellerPlace] = useState<string | null>(null);
  useEffect(() => {
    void api<Seller>("/profile").then((r) => {
      if (r.ok) { setSellerName(r.data.name); setSellerLanguage(r.data.language ?? null); setSellerPlace([r.data.business_name, r.data.city].filter(Boolean).join(", ") || null); }
    });
  }, []);
  return (
    <SetuShell title="Deal call">
      <CallView callId={callId} sellerName={sellerName} sellerLanguage={sellerLanguage} sellerPlace={sellerPlace} />
    </SetuShell>
  );
}
