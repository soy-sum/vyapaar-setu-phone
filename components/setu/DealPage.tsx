"use client";

// One deal (SPEC-phone-calls 14.7, 14.8; DESIGN.md §5 Deal and Bill): the amount, where it
// stands, the deal trail, what the buyer received, and the bill review once the buyer confirms.
// Phone-first: one main action in the bottom bar.

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { formatINR } from "@/lib/deal/format";
import { renderValue } from "@/lib/deal/lines";
import type { Bill, BillKind, SavedTerms } from "@/lib/finale/bill";
import { api, DEAL_STATUS_TEXT, dayText, problem, savedPasscode } from "@/lib/finale/client";
import { dueDate } from "@/lib/finale/deal-status";
import type { DealRow, DocumentRow } from "@/lib/finale/db";
import { LANGUAGES } from "@/lib/languages";
import { FileIcon, PRIMARY, SECONDARY } from "../Icons";
import { languageName } from "./BuyersPage";
import { SetuMark } from "./Logo";
import { StatusPill } from "./parts";
import { CARD, ErrorLine, INPUT, LABEL, SetuShell } from "./SetuShell";

interface DealData {
  deal: DealRow;
  buyer: { id: string; name: string; city: string | null; language: string; phone: string };
  seller: { name: string; billType: string; language?: string };
  documents: DocumentRow[];
  links: Record<string, string>;
  calls: { id: string; status: string; end_reason: string | null; started_at: string }[];
  draft: { bill: Bill; gaps: string[] } | null;
  draftError: string | null;
}

const WA_NOT_SENT = "Not sent on WhatsApp (WhatsApp not set, or outside the 24-hour window).";

const DRAFT_ERROR: Record<string, string> = {
  NO_TERMS: "No items were agreed on this deal yet.",
  LINE_INCOMPLETE: "An item has no quantity or rate in units yet.",
};

const nativeOf = (code: string | null | undefined) => LANGUAGES.find((l) => l.code === code)?.native ?? languageName(code ?? "");
const firstName = (name: string) => name.split(/\s+/)[0] ?? name;
const timeText = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const unitText = (unit: string | null | undefined) => (unit ? unit.replace("per_", "/ ") : "");

/** The one bottom bar of the page: white, pinned, one primary action. */
function BottomBar({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 z-10 -mx-4 mt-4 border-t border-border bg-surface px-4 pb-4 pt-3 sm:-mx-5 sm:px-5">{children}</div>;
}

const PRIMARY_BAR = "flex min-h-12 items-center justify-center rounded-[12px] bg-primary px-4 text-[16px] font-semibold text-white disabled:opacity-60";
const SECONDARY_BAR = "flex min-h-12 items-center justify-center rounded-[12px] border-[1.5px] border-[#C9CFD8] bg-surface px-4 text-[15px] font-semibold text-ink disabled:opacity-60";

/* ── Review bill ─────────────────────────────────────────────── */

function BillReview({ data, onSent, onBack }: { data: DealData; onSent: () => void; onBack: () => void }) {
  const draft = data.draft!;
  const [kind, setKind] = useState<BillKind>(draft.bill.kind);
  const [billDate, setBillDate] = useState(draft.bill.billDate);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"preview" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const bill = draft.bill;
  const due = bill.payment.creditDays === null ? null : dueDate(billDate, bill.payment.creditDays);
  const gaps = kind === "proforma" ? draft.gaps : draft.gaps.filter((gap) => gap === "Your business name");
  const rate = bill.gstRate;
  const buyerFirst = firstName(data.buyer.name);
  const callDay = data.calls.at(-1)?.started_at ?? null;
  const confirmedOnWhatsApp = data.documents.some((d) => d.kind === "summary" && d.buyer_reply === "confirm");

  async function preview() {
    setBusy("preview");
    setError(null);
    // A new tab cannot send the passcode, so the PDF is fetched here and opened from memory.
    const response = await fetch(`/api/setu/deals/${data.deal.id}/bill`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-setu-passcode": savedPasscode() },
      body: JSON.stringify({ preview: true, kind, billDate, note }),
    }).catch(() => null);
    setBusy(null);
    if (!response?.ok) {
      const json = (await response?.json().catch(() => null)) as { message?: string } | null;
      return setError(json?.message ?? "The preview could not be made. Is the call server running?");
    }
    window.open(URL.createObjectURL(await response.blob()), "_blank", "noopener");
  }

  async function send() {
    setBusy("send");
    setError(null);
    const result = await api<{ number: string; whatsapp: Record<"buyer" | "seller", { ok: boolean }> }>(`/deals/${data.deal.id}/bill`, { method: "POST", body: { kind, billDate, note } });
    setBusy(null);
    if (!result.ok) return setError(problem(result));
    setSent(result.data.whatsapp.buyer.ok ? `${result.data.number} sent to ${data.buyer.name} on WhatsApp.` : `${result.data.number} is saved. ${WA_NOT_SENT}`);
    onSent();
  }

  const money = (label: string, value: number) => (
    <div className="flex justify-between"><span className="text-ink-2">{label}</span><span>{formatINR(value)}</span></div>
  );
  const place = (city: string | null, state: string | null) => [city, state].filter(Boolean).join(", ");
  const sellerName = bill.seller.business ?? bill.seller.name;

  return (
    <SetuShell title="Review bill" back={{ onClick: onBack }}>
      <div className="mx-auto grid max-w-xl gap-3.5">
        {/* Proforma invoice / Estimate */}
        <div role="group" aria-label="Bill type" className="grid grid-cols-2 gap-1 rounded-[12px] bg-border p-1">
          {(["proforma", "estimate"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={kind === option} onClick={() => setKind(option)}
              className={`min-h-10 rounded-[9px] text-[15px] ${kind === option ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(20,22,26,0.12)]" : "font-medium text-ink-2"}`}>
              {option === "proforma" ? "Proforma invoice" : "Estimate"}
            </button>
          ))}
        </div>

        {/* The paper: the seller's business is the header; Setu only in the footer. */}
        <section aria-label="Bill preview" className="rounded-[6px] border border-border bg-surface p-4 tabular-nums shadow-[0_2px_0_#DCE1E7,0_4px_0_#E6EAEE]">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[16px] font-bold leading-tight">{sellerName}</p>
              {place(bill.seller.city, bill.seller.state) && <p className="text-[12px] leading-normal text-ink-2">{place(bill.seller.city, bill.seller.state)}</p>}
              {kind === "proforma" && (
                <p className="text-[12px] leading-normal"><span className="text-ink-2">GSTIN</span>{" "}
                  {bill.seller.gstin ?? <span className="rounded-[3px] bg-private-bg px-1">[YOUR GSTIN]</span>}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[12px] font-bold tracking-[0.04em] text-primary">{kind === "proforma" ? "PROFORMA INVOICE" : "ESTIMATE"}</p>
              <p className="text-[12px] leading-normal text-ink-2">{bill.number.replace(/^(PI|EST)/, kind === "proforma" ? "PI" : "EST")} · {dayText(billDate)}</p>
            </div>
          </div>
          <div className="mt-3 border-t border-divider pt-2.5">
            <p className="text-[12px] text-ink-2">Bill to</p>
            <p className="text-[14px] font-semibold leading-snug">{bill.buyer.company ?? bill.buyer.name}{place(bill.buyer.city, bill.buyer.state) ? ` · ${place(bill.buyer.city, bill.buyer.state)}` : ""}</p>
          </div>
          <div className="mt-3 border-b border-divider border-t border-t-ink">
            <div className="grid grid-cols-[1.6fr_0.9fr_1fr_1.1fr] gap-1.5 py-1.5 text-[11px] font-semibold text-ink-2">
              <span>Item{kind === "proforma" ? " · HSN" : ""}</span><span className="text-right">Qty</span><span className="text-right">Rate</span><span className="text-right">Amount</span>
            </div>
            {bill.lines.map((line, i) => (
              <div key={i} className="grid grid-cols-[1.6fr_0.9fr_1fr_1.1fr] gap-1.5 pb-2 pt-1.5 text-[13px]">
                <span>{line.label}{kind === "proforma" && <span className="block text-[11px] text-ink-2">{line.hsn ?? <span className="rounded-[3px] bg-private-bg px-1">HSN not set</span>}</span>}</span>
                <span className="text-right">{line.quantity.amount.toLocaleString("en-IN")} {line.quantity.unit}</span>
                <span className="text-right">{formatINR(line.price.amount)}{line.price.unit && <span className="block text-[11px] text-ink-2">{unitText(line.price.unit)}</span>}</span>
                <span className="text-right">{formatINR(line.amount)}</span>
              </div>
            ))}
          </div>
          <div className="mt-1 text-[13px] leading-[1.8]">
            {money("Taxable value", bill.taxable)}
            {bill.gst.igst !== undefined && money(`IGST${rate !== null ? ` ${rate}%` : ""}`, bill.gst.igst)}
            {bill.gst.cgst !== undefined && money(`CGST${rate !== null ? ` ${rate / 2}%` : ""}`, bill.gst.cgst)}
            {bill.gst.sgst !== undefined && money(`SGST${rate !== null ? ` ${rate / 2}%` : ""}`, bill.gst.sgst)}
            {bill.gst.gst !== undefined && money(`GST${rate !== null ? ` ${rate}%` : ""}`, bill.gst.gst)}
            <div className="mt-1 flex justify-between border-t border-ink pt-1 text-[16px] font-bold"><span>Total</span><span>{formatINR(bill.total)}</span></div>
          </div>
          {due && <p className="mt-2.5 text-[12px] leading-normal"><span className="font-semibold">Payment due {dayText(due)}</span></p>}
          {callDay && (
            <p className="mt-1.5 text-[11px] text-ink-2">
              Terms as agreed on the call of {shortDay(callDay)}{confirmedOnWhatsApp ? " and confirmed by the buyer on WhatsApp" : ""}.
            </p>
          )}
          <p className="mt-3 flex items-center gap-1.5 border-t border-divider pt-2 text-[11px] text-ink-2"><SetuMark size={12} />Sent via Vyapaar Setu</p>
        </section>

        <div className="flex flex-wrap gap-2 text-[13px]">
          <span className="rounded-[12px] border border-border bg-surface px-3 py-1">{buyerFirst} gets <span lang={data.buyer.language}>{nativeOf(data.buyer.language)}</span></span>
          {data.seller.language && <span className="rounded-[12px] border border-border bg-surface px-3 py-1">You get <span lang={data.seller.language}>{nativeOf(data.seller.language)}</span></span>}
          <span className="rounded-[12px] border border-border bg-surface px-3 py-1">Figures locked from the call</span>
        </div>

        {gaps.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-border bg-surface px-3 py-2.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="mt-0.5 shrink-0 text-primary"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.5" /></svg>
            <p className="flex-1 text-[14px] leading-[1.45]">
              {gaps.length === 1 ? `Add ${gaps[0].replace(/^Your /, "your ")} once, and every bill carries it.` : `Missing: ${gaps.join(", ")}. Add them once, and every bill carries them.`}
            </p>
            <Link className="text-[14px] font-semibold text-primary" href={gaps.some((g) => /HSN|product/i.test(g)) && gaps.length === 1 ? "/setu/catalogue" : "/setu/profile"}>Add</Link>
          </div>
        )}

        <details className={`${CARD} p-4`}>
          <summary className="cursor-pointer text-[14px] font-semibold">Bill date and note</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label className={LABEL} htmlFor="bill-date">Bill date</label><input id="bill-date" type="date" className={INPUT} value={billDate} onChange={(e) => setBillDate(e.target.value)} /></div>
            <div><p className={LABEL}>Payment due</p><p className="flex min-h-11 items-center font-semibold">{due ? dayText(due) : "—"}</p></div>
          </div>
          <label className={`${LABEL} mt-3`} htmlFor="bill-note">Note on the bill (optional)</label>
          <textarea id="bill-note" className={`${INPUT} min-h-20`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: bank details, or dispatch from Ludhiana" />
        </details>

        <ErrorLine text={error} />
        {sent && <p role="status" className="rounded-[10px] border border-paid bg-paid-bg px-3 py-2 text-sm text-paid">{sent}</p>}
        <BottomBar>
          <button type="button" className={`${PRIMARY_BAR} w-full`} disabled={busy !== null || sent !== null} onClick={() => void send()}>{busy === "send" ? "Sending…" : `Send bill to ${buyerFirst} on WhatsApp`}</button>
          <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 text-[13px] text-ink-2">
            <button type="button" className="min-h-9 font-semibold text-primary underline disabled:opacity-60" disabled={busy !== null} onClick={() => void preview()}>{busy === "preview" ? "Making PDF…" : "Preview the PDF"}</button>
            <span>· To change a figure, call {buyerFirst} again.</span>
          </p>
        </BottomBar>
      </div>
    </SetuShell>
  );
}

/** Sends a summary or bill again that did not go out (it is sent exactly as saved). */
function RetryButton({ dealId, documentId, onDone }: { dealId: string; documentId: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-1">
      <button
        type="button"
        className={`${SECONDARY} min-h-9 px-3 py-1 text-sm`}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const result = await api<{ whatsapp: { ok: boolean; error?: string } }>(`/deals/${dealId}/resend`, { method: "POST", body: { documentId } });
          setBusy(false);
          if (!result.ok) return setError(problem(result));
          if (!result.data.whatsapp.ok) return setError(`Still not sent (${result.data.whatsapp.error ?? "WhatsApp"}). Check WhatsApp is set up, and that they joined the sandbox.`);
          onDone();
        }}
      >
        {busy ? "Sending…" : "Retry"}
      </button>
      <ErrorLine text={error} />
    </div>
  );
}

/* ── Deal trail ──────────────────────────────────────────────── */

type StepState = "done" | "current" | "todo";
interface Step { title: string; detail: ReactNode; state: StepState }

const ORDER = ["drafting", "agreed_on_call", "summary_sent", "changes_asked", "order_confirmed", "bill_sent", "paid"];
const reached = (status: string, at: string) => ORDER.indexOf(status) >= ORDER.indexOf(at);

function trailOf(data: DealData): Step[] {
  const { deal, buyer } = data;
  const s = deal.status;
  const buyerFirst = firstName(buyer.name);
  const summary = data.documents.filter((d) => d.kind === "summary" && d.recipient === "buyer").at(-1);
  const bill = data.documents.filter((d) => (d.kind === "proforma" || d.kind === "estimate") && d.recipient === "buyer").at(-1);
  const confirmed = s === "order_confirmed" || s === "bill_sent" || s === "paid";
  const sellerLang = data.seller.language ? languageName(data.seller.language) : null;

  return [
    {
      title: s === "drafting" ? "Being agreed" : "Agreed on call",
      detail: s === "drafting" ? `Call ${buyerFirst} to continue` : `Both said yes at the read-back${summary ? ` · ${timeText(summary.created_at)}` : ""}`,
      state: s === "drafting" ? "current" : "done",
    },
    {
      title: "Summary sent on WhatsApp",
      detail: summary?.sent_at
        ? `${languageName(buyer.language)} to ${buyerFirst}${sellerLang ? `, ${sellerLang} copy to you` : ""} · ${timeText(summary.sent_at)}`
        : s === "agreed_on_call" ? "Not sent yet" : "Sent when the call ends",
      state: summary?.sent_at || (reached(s, "summary_sent") && s !== "drafting") ? "done" : s === "agreed_on_call" ? "current" : "todo",
    },
    {
      title: s === "changes_asked" ? `${buyerFirst} asked for a change` : `${buyerFirst} confirmed the order`,
      detail: s === "changes_asked" ? "Call to agree it"
        : summary?.buyer_reply === "confirm" ? `Replied on WhatsApp${summary.replied_at ? ` · ${timeText(summary.replied_at)}` : ""} · written proof saved`
          : confirmed ? "Confirmed another way" : "Replies 1, or sends a voice note",
      state: confirmed ? "done" : s === "summary_sent" || s === "changes_asked" ? "current" : "todo",
    },
    {
      title: s === "bill_sent" || s === "paid" ? "Bill sent" : "Send the bill",
      detail: bill?.sent_at ? `${bill.kind === "proforma" ? "Proforma invoice" : "Estimate"} ${bill.text ?? ""} · ${shortDay(bill.sent_at)}`
        : `${data.draft?.bill.kind === "estimate" ? "Estimate" : "Proforma invoice"}${s === "order_confirmed" ? ", ready to review" : ""}`,
      state: s === "bill_sent" || s === "paid" ? "done" : s === "order_confirmed" ? "current" : "todo",
    },
    {
      title: s === "paid" ? "Paid" : "Payment due",
      detail: s === "paid" && deal.paid_at ? `Paid on ${shortDay(deal.paid_at)}`
        : deal.due_date ? `Due ${dayText(deal.due_date)}`
          : data.draft?.bill.payment.creditDays ? `${data.draft.bill.payment.creditDays} days from the bill date` : "From the bill date",
      state: s === "paid" ? "done" : s === "bill_sent" ? "current" : "todo",
    },
  ];
}

function Trail({ steps }: { steps: Step[] }) {
  return (
    <section className="rounded-[16px] border border-border bg-surface px-4 pb-1.5 pt-3.5">
      <h2 className="mb-2.5 text-[13px] font-semibold text-ink-2">Deal trail</h2>
      <ol>
        {steps.map((step, i) => {
          const last = i === steps.length - 1;
          const lineDone = step.state === "done" && steps[i + 1]?.state === "done";
          return (
            <li key={i} className="flex gap-3" aria-current={step.state === "current" ? "step" : undefined}>
              <div className="flex flex-col items-center">
                <span aria-hidden className={`size-3.5 shrink-0 rounded-full ${step.state === "done" ? "bg-primary" : step.state === "current" ? "border-2 border-primary bg-surface" : "border-2 border-[#C9CFD8] bg-surface"}`} />
                {!last && <span aria-hidden className={`w-0.5 flex-1 ${lineDone ? "bg-primary" : "bg-[#C9CFD8]"}`} />}
              </div>
              <div className={`flex-1 ${last ? "pb-2.5" : "pb-3.5"}`}>
                <p className={`text-[15px] font-semibold leading-none ${step.state === "current" ? "text-primary" : step.state === "todo" ? "text-ink-2" : ""}`}>
                  {step.title}<span className="sr-only">{step.state === "done" ? " (done)" : step.state === "current" ? " (next)" : ""}</span>
                </p>
                <p className="mt-1 text-[13px] leading-normal text-ink-2">{step.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ── The page ────────────────────────────────────────────────── */

export function DealPage({ dealId }: { dealId: string }) {
  const [data, setData] = useState<DealData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [sellerCopy, setSellerCopy] = useState(false);

  const load = useCallback(async () => {
    const result = await api<DealData>(`/deals/${dealId}`);
    if (result.ok) {
      setData(result.data);
      setError(null);
    } else setError(problem(result));
  }, [dealId]);
  useEffect(() => { void load(); }, [load]);

  const [notice, setNotice] = useState<string | null>(null);

  async function act(action: "mark_confirmed" | "mark_paid" | "remind") {
    if (action === "mark_paid" && !window.confirm("Mark this deal as paid?")) return;
    setBusy(true);
    setNotice(null);
    const result = action === "remind"
      ? await api<{ whatsapp: { ok: boolean } }>(`/deals/${dealId}/remind`, { method: "POST" })
      : await api(`/deals/${dealId}`, { method: "POST", body: { action } });
    setBusy(false);
    if (!result.ok) return setError(problem(result));
    setError(null);
    if (action === "remind") setNotice((result.data as { whatsapp: { ok: boolean } }).whatsapp.ok ? "Reminder sent on WhatsApp." : `Reminder not sent: ${WA_NOT_SENT.replace("Not sent on WhatsApp ", "")}`);
    void load();
  }
  const markConfirmed = () => act("mark_confirmed");

  if (!data) return <SetuShell title="Deal" back={{ href: "/setu" }}><section className={CARD}><p className="text-ink-2">Loading the deal…</p><ErrorLine text={error} /></section></SetuShell>;
  const { deal, buyer } = data;

  if (reviewing && deal.status === "order_confirmed" && data.draft) {
    return <BillReview data={data} onBack={() => { setReviewing(false); window.scrollTo(0, 0); }} onSent={() => void load()} />;
  }

  const status = DEAL_STATUS_TEXT[deal.status] ?? { text: deal.status, tone: "neutral" as const };
  const total = (deal.terms as { totals?: { total?: number } } | null)?.totals?.total ?? null;
  const summary = data.documents.filter((d) => d.kind === "summary" && d.recipient === "buyer").at(-1);
  const summaryCopy = data.documents.filter((d) => d.kind === "summary" && d.recipient === "seller").at(-1);
  const buyerFirst = firstName(buyer.name);
  const callHref = `/setu/buyers/${buyer.id}`;

  // One line of terms: rate · GST · credit.
  const saved = deal.terms as SavedTerms | null;
  const bill = data.draft?.bill;
  const firstPrice = bill?.lines[0]?.price ?? saved?.lines.find((l) => l.price)?.price ?? null;
  const creditDays = bill?.payment.creditDays ?? saved?.terms.creditDays ?? null;
  const gstPart = bill?.gstRate != null ? `${bill.gstType === "cgst_sgst" ? "CGST + SGST" : bill.gstType === "igst" ? "IGST" : "GST"} ${bill.gstRate}%` : null;
  const termsLine = [
    firstPrice ? renderValue({ lineId: "", field: "price" }, firstPrice, "en-IN") : null,
    gstPart,
    creditDays ? `${creditDays} days credit` : null,
  ].filter(Boolean).join(" · ");

  const started = deal.created_at ? `Deal started ${shortDay(deal.created_at)}` : null;
  const subtitle = [deal.title.includes(buyer.name) ? null : buyer.name, started, `${data.calls.length} ${data.calls.length === 1 ? "call" : "calls"}`].filter(Boolean).join(" · ");
  const shown = sellerCopy && summaryCopy ? summaryCopy : summary;

  return (
    <SetuShell title={deal.title} back={{ href: callHref }} subtitle={subtitle}>
      <div className="mx-auto grid max-w-xl gap-3">
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            {total !== null ? <p className="text-[32px] font-bold leading-tight tabular-nums">{formatINR(total)}</p> : <p className="text-[17px] text-ink-2">Amount not agreed yet</p>}
            <StatusPill text={status.text} strong={deal.status !== "drafting" && deal.status !== "changes_asked" && deal.status !== "paid"} tone={deal.status === "paid" ? "paid" : deal.status === "changes_asked" ? "private" : undefined} />
          </div>
          {termsLine && <p className="mt-0.5 text-[14px] text-ink-2 tabular-nums">{termsLine}</p>}
        </div>

        <Trail steps={trailOf(data)} />

        {notice && <p role="status" className="rounded-[10px] border border-paid bg-paid-bg px-3 py-2 text-sm text-paid">{notice}</p>}
        <ErrorLine text={error} />

        {deal.status === "order_confirmed" && !data.draft && (
          <section className={CARD}><h2 className="text-[17px] font-semibold">Review bill</h2><p className="mt-1 text-ink-2">{DRAFT_ERROR[data.draftError ?? ""] ?? "The bill could not be drafted."}</p></section>
        )}

        {shown?.text && (
          <section className="rounded-[16px] border border-border bg-surface px-3.5 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-ink-2">{sellerCopy && summaryCopy ? "Your copy of the summary" : `Summary ${buyerFirst} received`}</h2>
              {summaryCopy?.text && (
                <button type="button" className="min-h-11 text-[13px] font-semibold text-primary" onClick={() => setSellerCopy(!sellerCopy)}>
                  {sellerCopy ? `${buyerFirst}'s copy` : `${data.seller.language ? languageName(data.seller.language) : "Your"} copy`}
                </button>
              )}
            </div>
            <p lang={shown.lang ?? undefined} className="mt-1 whitespace-pre-line rounded-[10px] bg-surface-2 px-3 py-2.5 text-[14px] leading-normal">{shown.text}</p>
            {!shown.sent_at && <p className="mt-1.5 text-[13px] text-ink-2">{WA_NOT_SENT}</p>}
          </section>
        )}

        <section className={`${CARD} p-4`}>
          <h2 className="text-[13px] font-semibold text-ink-2">Sent on WhatsApp</h2>
          {data.documents.length === 0 && <p className="mt-1 text-ink-2">Nothing sent yet. The summary goes on WhatsApp when a call ends.</p>}
          <ul className="mt-1 divide-y divide-divider text-sm">
            {data.documents.filter((d) => d.recipient === "buyer").map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-start gap-2 py-2">
                <FileIcon />
                <div className="flex-1">
                  <p className="font-semibold">
                    {doc.kind === "summary" ? `Deal summary ${doc.version}` : doc.kind === "quotation" ? `Quotation ${doc.text ?? ""}` : `${doc.kind === "proforma" ? "Proforma invoice" : "Estimate"} ${doc.text ?? ""}`}
                  </p>
                  <p className="text-ink-2">
                    {doc.sent_at ? `Sent ${new Date(doc.sent_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : WA_NOT_SENT}
                    {doc.buyer_reply === "confirm" && ` · ${buyer.name} tapped Confirm order`}
                    {doc.buyer_reply === "change" && ` · ${buyer.name} asked for a change`}
                  </p>
                  {!doc.sent_at && doc.kind !== "quotation" && <RetryButton dealId={deal.id} documentId={doc.id} onDone={() => void load()} />}
                  {data.links[doc.id] && <a className="font-semibold text-primary underline" href={data.links[doc.id]} target="_blank" rel="noreferrer">Open PDF</a>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {data.calls.length > 0 && (
          <section className={`${CARD} p-4`}>
            <h2 className="text-[13px] font-semibold text-ink-2">Calls on this deal</h2>
            <ul className="mt-1 divide-y divide-divider">
              {data.calls.map((call) => (
                <li key={call.id}><Link className="flex min-h-11 items-center text-primary underline" href={`/setu/calls/${call.id}`}>{new Date(call.started_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</Link></li>
              ))}
            </ul>
          </section>
        )}

        {/* The one next step for this status. */}
        <BottomBar>
          {deal.status === "drafting" && (
            <Link href={callHref} className={`${PRIMARY_BAR} w-full`}>Call {buyerFirst} to continue</Link>
          )}
          {(deal.status === "agreed_on_call" || deal.status === "summary_sent") && (
            <>
              <div className="flex gap-2.5">
                <Link href={callHref} className={SECONDARY_BAR}>Call again</Link>
                <button type="button" className={`${deal.status === "agreed_on_call" ? PRIMARY_BAR : SECONDARY_BAR} flex-1`} disabled={busy} onClick={() => void markConfirmed()}>
                  {busy ? "Saving…" : `${buyerFirst} confirmed another way`}
                </button>
              </div>
              <p className="mt-1 text-center text-[13px] text-ink-2">
                {deal.status === "summary_sent" ? `Waiting for ${buyerFirst} to confirm on WhatsApp. ` : ""}Only if they confirmed on a call or a message.
              </p>
            </>
          )}
          {deal.status === "changes_asked" && (
            <>
              <Link href={callHref} className={`${PRIMARY_BAR} w-full`}>Call {buyerFirst}</Link>
              <p className="mt-1 text-center text-[13px] text-ink-2">{buyerFirst} wants to change something. The call continues this deal.</p>
            </>
          )}
          {deal.status === "order_confirmed" && (
            <div className="flex gap-2.5">
              <Link href={callHref} className={SECONDARY_BAR}>Call again</Link>
              <button type="button" className={`${PRIMARY_BAR} flex-1`} disabled={!data.draft} onClick={() => { setReviewing(true); window.scrollTo(0, 0); }}>Review bill</button>
            </div>
          )}
          {deal.status === "bill_sent" && (
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" className={SECONDARY_BAR} disabled={busy} onClick={() => void act("remind")}>Remind on WhatsApp</button>
              <button type="button" className={PRIMARY_BAR} disabled={busy} onClick={() => void act("mark_paid")}>Mark paid</button>
            </div>
          )}
          {deal.status === "paid" && (
            <Link href={callHref} className={`${SECONDARY_BAR} w-full`}>Call {buyerFirst} again</Link>
          )}
        </BottomBar>
      </div>
    </SetuShell>
  );
}
