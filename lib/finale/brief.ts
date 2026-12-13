// "Before you call" (DESIGN.md §5 Buyer, Connecting): what the seller should know about a buyer,
// computed only from her past deals with him. Pure and read-only. A line without enough data is
// left out (null), never guessed. The seller's app only: it never goes toward the buyer.

import { lineLabel, renderValue } from "@/lib/deal/lines";
import type { Price, Quantity } from "@/lib/deal/types";
import type { DealRow } from "./db";

const DAY = 86_400_000;

type Deal = Pick<DealRow, "status" | "terms" | "created_at" | "updated_at" | "due_date" | "paid_at">;

interface Terms {
  lines?: { product: string | null; sizeMm: number | null; quantity: Quantity | null; price: Price | null }[];
  terms?: { freightPaidBy?: string | null };
  totals?: { total?: number };
  changes?: { ref?: { field?: string }; from?: unknown; to?: unknown; by?: string; at?: string }[];
}

export interface BuyerBrief {
  /** Agreed deals (past drafting), and the date of the first one. */
  deals: number;
  since: string | null;
  /** Rupees agreed in deals started this calendar year. */
  yearTotal: number;
  /** Average days paid after the due date (0 when on time), over paid deals; null without one. */
  lateDays: number | null;
  /** Bills sent and past their due date today. */
  overdueNow: number;
  /** The newest agreed deal: "40 box E6013 3.15 mm at ₹1,460 per box", and when. */
  lastDeal: { text: string; at: string } | null;
  /** Average rupees the rate came down from the first figure said, over deals where it changed. */
  settlesBelow: number | null;
  /** Average days between agreed deals (needs three), and whether the next one is due by now. */
  rhythmDays: number | null;
  nextDue: boolean;
  /** Who pays freight, when every agreed deal (two or more) said the same. */
  freight: "buyer" | "seller" | null;
}

const termsOf = (deal: Deal) => (deal.terms ?? {}) as Terms;
const isAgreed = (deal: Deal) => deal.status !== "drafting";
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

function lineText(line: NonNullable<Terms["lines"]>[number]): string | null {
  if (!line.quantity || !line.price) return null;
  const quantity = renderValue({ lineId: "", field: "quantity" }, line.quantity, "en-IN");
  const price = renderValue({ lineId: "", field: "price" }, line.price, "en-IN");
  const label = line.product ? ` ${lineLabel(line as never)}` : "";
  return `${quantity}${label} at ${price}`;
}

export function buyerBrief(all: Deal[], now = new Date()): BuyerBrief {
  const agreed = all.filter(isAgreed).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const year = now.getUTCFullYear();
  const today = now.toISOString().slice(0, 10);

  const paid = agreed.filter((d) => d.paid_at && d.due_date);
  const lateDays = paid.length === 0 ? null
    : Math.round(paid.reduce((sum, d) => sum + Math.max(0, days(`${d.due_date}T00:00:00Z`, d.paid_at!)), 0) / paid.length);

  const newest = agreed.at(-1);
  const newestLine = newest ? (termsOf(newest).lines ?? []).map(lineText).find(Boolean) ?? null : null;

  // How far the rate came down from the first figure said, per deal where it changed.
  const drops: number[] = [];
  for (const deal of agreed) {
    const t = termsOf(deal);
    const first = (t.changes ?? []).find((c) => c.ref?.field === "price");
    const from = (first?.from as Price | undefined)?.amount;
    const final = t.lines?.find((l) => l.price)?.price?.amount;
    if (typeof from === "number" && typeof final === "number" && from > final) drops.push(from - final);
  }

  let rhythmDays: number | null = null;
  if (agreed.length >= 3) {
    const gaps = agreed.slice(1).map((d, i) => days(agreed[i].created_at, d.created_at));
    rhythmDays = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length);
  }

  const freights = agreed.map((d) => termsOf(d).terms?.freightPaidBy ?? null);
  const freight = agreed.length >= 2 && freights.every((f) => f !== null && f === freights[0]) && (freights[0] === "buyer" || freights[0] === "seller") ? freights[0] : null;

  return {
    deals: agreed.length,
    since: agreed[0]?.created_at ?? null,
    yearTotal: agreed.filter((d) => new Date(d.created_at).getUTCFullYear() === year).reduce((sum, d) => sum + (termsOf(d).totals?.total ?? 0), 0),
    lateDays,
    overdueNow: all.filter((d) => d.status === "bill_sent" && d.due_date && d.due_date < today).length,
    lastDeal: newest && newestLine ? { text: newestLine, at: newest.created_at } : null,
    settlesBelow: drops.length === 0 ? null : Math.round(drops.reduce((a, b) => a + b, 0) / drops.length),
    rhythmDays,
    nextDue: rhythmDays !== null && newest ? days(newest.created_at, now.toISOString()) >= rhythmDays : false,
    freight,
  };
}

/** How many of the six planks (product, quantity, rate, freight, delivery, payment) a saved deal has laid. */
export function planksLaid(saved: unknown): number {
  const t = (saved ?? {}) as Terms & { terms?: { deliveryDays?: number | null; deliveryPlace?: string | null; paymentTerms?: string | null; creditDays?: number | null } };
  const lines = t.lines ?? [];
  const terms = t.terms ?? {};
  return [
    lines.length > 0 && lines.every((l) => l.product),
    lines.length > 0 && lines.every((l) => l.quantity),
    lines.length > 0 && lines.every((l) => l.price),
    terms.freightPaidBy != null,
    terms.deliveryDays != null || terms.deliveryPlace != null,
    terms.paymentTerms != null || terms.creditDays != null,
  ].filter(Boolean).length;
}
