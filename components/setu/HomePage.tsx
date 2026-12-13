"use client";

// The seller's home (SPEC-phone-calls 14.8): what she checks first every morning. Who she has to
// collect money from, and who to ping; then this week's line, first-bill readiness, and the one
// main action, Call a buyer, pinned at the bottom.

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatINR } from "@/lib/deal/format";
import { api, dayText, problem } from "@/lib/finale/client";
import type { CollectItem, Home, PingItem, QuoteItem } from "@/lib/finale/home";
import { Empty, MiniPlanks, StatusPill } from "./parts";
import { ErrorLine, SetuShell } from "./SetuShell";

/** Quotations on Home: the stage of each, from its deal status (lib/finale/home.ts). */
const STAGE_TEXT: Record<QuoteItem["stage"], string> = {
  waiting: "Waiting to be marked done",
  change_asked: "Change asked",
  payment_pending: "Payment pending",
  paid: "Payment completed",
};

function QuoteRow({ item, onDone }: { item: QuoteItem; onDone: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const action = item.stage === "waiting" || item.stage === "change_asked" ? "mark_confirmed" : item.stage === "payment_pending" ? "mark_paid" : null;

  async function act() {
    if (!action) return;
    const question = action === "mark_confirmed"
      ? `Mark the order from ${item.buyer} as done? Only if they confirmed it (on a call or a message). Payment is then pending.`
      : `Mark ${item.amount !== null ? formatINR(item.amount) : "this order"} from ${item.buyer} as paid?`;
    if (!window.confirm(question)) return;
    setBusy(true);
    setError(null);
    // The same status moves as the deal page (lib/finale/deal-status.ts decides if they apply).
    const result = await api(`/deals/${item.dealId}`, { method: "POST", body: { action } });
    setBusy(false);
    if (!result.ok) return setError(problem(result));
    onDone(action === "mark_confirmed" ? `${item.buyer}'s order marked done. Payment is pending.` : `${item.buyer}'s payment marked completed.`);
  }

  return (
    <li className="px-3.5 py-3">
      <Link href={`/setu/deals/${item.dealId}`} className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-[15px] font-semibold">{item.buyer}<span className="font-normal text-ink-2"> · {item.title}</span></span>
        {item.amount !== null && <span className="text-[16px] font-bold tabular-nums">{formatINR(item.amount)}</span>}
      </Link>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <span className="flex-1">
          <StatusPill text={STAGE_TEXT[item.stage]} strong={item.stage === "payment_pending"} tone={item.stage === "paid" ? "paid" : item.stage === "change_asked" ? "private" : undefined} />
          {item.stage === "payment_pending" && item.dueDate && <span className="ml-2 text-[13px] text-ink-2">due {dayText(item.dueDate)}</span>}
          {item.stage === "paid" && <span className="ml-2 text-[13px] text-ink-2">{new Date(item.since).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}
        </span>
        {action && (
          <button type="button" className={`${SMALL} ${action === "mark_paid" ? "bg-primary text-white" : "border-[1.5px] border-primary bg-surface text-primary"}`} disabled={busy} onClick={() => void act()}>
            {busy ? "Saving…" : action === "mark_paid" ? "Mark paid" : "Mark as done"}
          </button>
        )}
      </div>
      <ErrorLine text={error} />
    </li>
  );
}

interface HomeData {
  quotations?: QuoteItem[];
  seller: { name: string; business?: string | null; language?: string };
  /** Planks laid per open deal. */
  laid?: Record<string, number>;
  home: Home;
  firstBill: string[];
  buyers: number;
}

const PING_TEXT: Record<PingItem["reason"], (buyer: string) => string> = {
  no_reply: () => "Summary sent, no reply for a day",
  change_asked: () => "Asked to change something",
  no_agreement: () => "The last call ended without agreement",
  agreed_not_sent: () => "Agreed on the call; the summary did not go out",
};

function dueText(item: CollectItem) {
  if (item.overdueDays > 0) return { text: `${item.overdueDays} day${item.overdueDays === 1 ? "" : "s"} overdue`, tone: "bad" as const };
  if (item.overdueDays === 0) return { text: "Due today", tone: "attention" as const };
  if (item.overdueDays >= -7) return { text: `Due in ${-item.overdueDays} day${item.overdueDays === -1 ? "" : "s"}`, tone: "neutral" as const };
  return { text: `Due ${dayText(item.dueDate).replace(/ \d{4}$/, "")}`, tone: "neutral" as const };
}

/** "98000 00002" → a wa.me link, from the seller's own WhatsApp. */
const waLink = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
};

const PhoneGlyph = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
);
const MessageGlyph = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
);
const ROUND = "grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] border-[#C9CFD8] bg-surface text-ink";
const SMALL = "min-h-9 rounded-[10px] px-3 text-[13px] font-semibold disabled:opacity-60";

function CollectRow({ item, onDone }: { item: CollectItem; onDone: (message: string) => void }) {
  const [busy, setBusy] = useState<"remind" | "paid" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const due = dueText(item);
  const overdue = item.overdueDays > 0;

  async function act(kind: "remind" | "paid") {
    if (kind === "paid" && !window.confirm(`Mark ${formatINR(item.amount)} from ${item.buyer} as paid?`)) return;
    setBusy(kind);
    setError(null);
    const result = kind === "remind"
      ? await api<{ whatsapp: { ok: boolean } }>(`/deals/${item.dealId}/remind`, { method: "POST" })
      : await api(`/deals/${item.dealId}`, { method: "POST", body: { action: "mark_paid" } });
    setBusy(null);
    if (!result.ok) return setError(problem(result));
    if (kind === "remind") onDone((result.data as { whatsapp: { ok: boolean } }).whatsapp.ok ? `Reminder sent to ${item.buyer} on WhatsApp.` : `Reminder not sent: WhatsApp is not set up, or ${item.buyer} has not written in 24 hours.`);
    else onDone(`${formatINR(item.amount)} from ${item.buyer} marked paid.`);
  }

  return (
    <li className="px-3.5 py-3">
      <Link href={`/setu/deals/${item.dealId}`} className="flex items-baseline justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold">{item.buyer}</span>
          <span className="block truncate text-[12px] text-ink-2">{item.title}</span>
        </span>
        <span className="text-[16px] font-bold tabular-nums">{formatINR(item.amount)}</span>
      </Link>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <p className={`min-w-0 flex-1 text-[13px] ${overdue ? "font-semibold text-danger" : "text-ink-2"}`}>{due.text}</p>
        <button type="button" className={`${SMALL} ${overdue ? "bg-primary text-white" : "border-[1.5px] border-primary bg-surface text-primary"}`} disabled={busy !== null} onClick={() => void act("remind")}>{busy === "remind" ? "Sending…" : "Remind on WhatsApp"}</button>
        <button type="button" className={`${SMALL} border-[1.5px] border-[#C9CFD8] bg-surface text-ink`} disabled={busy !== null} onClick={() => void act("paid")}>{busy === "paid" ? "Saving…" : "Mark paid"}</button>
      </div>
      <ErrorLine text={error} />
    </li>
  );
}

export function HomePage() {
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await api<HomeData>("/home");
    if (result.ok) {
      setData(result.data);
      setError(null);
    } else setError(problem(result));
  }, []);
  useEffect(() => { void load(); }, [load]);

  const home = data?.home;
  const hero = (
    <header className="-mx-4 -mt-6 bg-ink px-4 pb-4 pt-[18px] text-white sm:mx-auto sm:mt-0 sm:max-w-xl sm:rounded-[16px] sm:px-5">
      <div className="mx-auto max-w-xl">
        <div className="flex items-center justify-between gap-3 text-[14px] text-[#B9C0CA]">
          <h1 className="font-normal"><span lang="hi">नमस्ते</span>{data ? `, ${data.seller.name}` : ""}</h1>
          {data?.seller.business && <p className="truncate text-[13px]">{data.seller.business}</p>}
        </div>
        <p className="mt-1.5 text-[30px] font-bold leading-[1.15] tabular-nums">{home ? formatINR(home.dueThisWeek) : "…"}</p>
        <p className="text-[14px] text-call-ink-soft">
          to collect this week{home && <> · <span className={`tabular-nums ${home.overdue > 0 ? "font-semibold text-[#FFB4AB]" : ""}`}>{formatINR(home.overdue)} overdue</span></>}
        </p>
      </div>
    </header>
  );

  return (
    <SetuShell
      title="Home"
      hero={hero}
      bottom={<Link href="/setu/buyers" className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-primary text-[17px] font-semibold text-white"><PhoneGlyph />Call a buyer</Link>}
    >
      <div className="mx-auto grid max-w-xl gap-2">
        <ErrorLine text={error} />
        {notice && <p role="status" className="rounded-[10px] border border-paid bg-paid-bg px-3 py-2 text-sm text-paid">{notice}</p>}

        {/* 1. To collect: most overdue first */}
        <div className="flex items-baseline justify-between pt-1">
          <h2 className="text-[16px] font-bold">To collect</h2>
          {home && home.toCollect.length > 0 && <Link href="/setu/history" className="text-[13px] font-semibold text-primary">All deals</Link>}
        </div>
        <section className="rounded-[16px] border border-border bg-surface">
          {!home && <p className="px-3.5 py-3 text-ink-2">Loading…</p>}
          {home && home.toCollect.length === 0 && <Empty>Nobody owes you money right now. Bills you send show up here with their due date.</Empty>}
          <ul className="divide-y divide-divider">
            {home?.toCollect.map((item) => <CollectRow key={item.dealId} item={item} onDone={(message) => { setNotice(message); void load(); }} />)}
          </ul>
        </section>

        {/* Quotations: waiting to be marked done → payment pending → payment completed */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-3">
          <h2 className="text-[16px] font-bold">Quotations</h2>
          {data?.quotations && data.quotations.length > 0 && (
            <p className="text-[13px] text-ink-2 tabular-nums">
              {(["waiting", "payment_pending", "paid"] as const).map((stage) => `${data.quotations!.filter((q) => q.stage === stage).length} ${stage === "waiting" ? "waiting" : stage === "payment_pending" ? "payment pending" : "paid"}`).join(" · ")}
            </p>
          )}
        </div>
        <section className="rounded-[16px] border border-border bg-surface">
          {data && (data.quotations ?? []).length === 0 && <Empty>No quotations yet. One appears here when a call ends with both saying yes.</Empty>}
          <ul className="divide-y divide-divider">
            {data?.quotations?.map((item) => <QuoteRow key={item.dealId} item={item} onDone={(message) => { setNotice(message); void load(); }} />)}
          </ul>
        </section>

        {/* 2. To ping */}
        <h2 className="pt-3 text-[16px] font-bold">To ping</h2>
        <section className="rounded-[16px] border border-border bg-surface">
          {home && home.toPing.length === 0 && <Empty>Nobody is waiting on you.</Empty>}
          <ul className="divide-y divide-divider">
            {home?.toPing.map((item) => (
              <li key={item.dealId} className="flex items-center gap-2.5 px-3.5 py-3">
                <Link href={`/setu/deals/${item.dealId}`} className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{item.buyer}</span>
                  <span className="block text-[13px] text-ink-2">{PING_TEXT[item.reason](item.buyer)}</span>
                  {data?.laid?.[item.dealId] !== undefined && (
                    <span className="mt-1 flex items-center gap-2 text-[12px] text-ink-2"><MiniPlanks laid={data.laid[item.dealId]} />{item.title}</span>
                  )}
                </Link>
                <Link href={`/setu/buyers/${item.buyerId}`} aria-label={`Call ${item.buyer}`} className={ROUND}><PhoneGlyph /></Link>
                {item.phone && <a href={waLink(item.phone)} target="_blank" rel="noreferrer" aria-label={`Message ${item.buyer} on WhatsApp`} className={ROUND}><MessageGlyph /></a>}
              </li>
            ))}
          </ul>
        </section>

        {/* 3. Get ready for your first bill */}
        {data && data.firstBill.length > 0 && (
          <section className="mt-3 rounded-[16px] border-[1.5px] border-dashed border-primary bg-surface px-4 py-3">
            <h2 className="text-[16px] font-bold">Get ready for your first bill</h2>
            <p className="mt-0.5 text-[14px] text-ink-2">Bills need these. Add them once: {data.firstBill.join(", ")}.</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Link href="/setu/profile" className={`${SMALL} flex items-center border-[1.5px] border-primary text-primary`}>Open profile</Link>
              <Link href="/setu/catalogue" className={`${SMALL} flex items-center border-[1.5px] border-[#C9CFD8]`}>Open products</Link>
            </div>
          </section>
        )}
      </div>
    </SetuShell>
  );
}
