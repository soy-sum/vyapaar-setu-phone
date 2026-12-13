// The deal as a bridge (design guideline, 13 Dec): six planks (product, quantity, rate, freight,
// delivery, payment) and the latest figure that sits on the arch. Pure and read-only: built from
// the live card the call server already sends, so nothing about the call changes.

import type { CardFigure, LiveCard } from "./card";

export type PlankName = "product" | "quantity" | "rate" | "freight" | "delivery" | "payment";
/** laid = agreed; new = laid by the latest figure; confirming = said, not yet settled; empty = not discussed. */
export type PlankState = "laid" | "new" | "confirming" | "empty";

export interface Plank {
  name: PlankName;
  label: string;
  text: string | null;
  state: PlankState;
}

export const PLANK_LABELS: Record<PlankName, string> = {
  product: "Product",
  quantity: "Quantity",
  rate: "Rate",
  freight: "Freight",
  delivery: "Delivery",
  payment: "Payment",
};

/** One figure on the card, with a stable key: `<lineId>:quantity`, `<lineId>:rate`, `freight`, … */
export interface KeyedFigure {
  key: string;
  plank: Exclude<PlankName, "product">;
  /** What it is, for the tile: "Rate · E6013 3.15 mm". */
  label: string;
  lineId: string | null;
  figure: CardFigure;
}

export function figuresOf(card: LiveCard): KeyedFigure[] {
  const several = card.items.length > 1;
  const named = (base: string, item: string) => (several ? `${base} · ${item}` : base);
  return [
    ...card.items.flatMap((item): KeyedFigure[] => [
      { key: `${item.id}:quantity`, plank: "quantity", label: named("Quantity", item.label), lineId: item.id, figure: item.quantity },
      { key: `${item.id}:rate`, plank: "rate", label: named("Rate", item.label), lineId: item.id, figure: item.rate },
    ]),
    { key: "freight", plank: "freight", label: "Freight", lineId: null, figure: card.terms.freight },
    { key: "delivery", plank: "delivery", label: "Delivery", lineId: null, figure: card.terms.delivery },
    { key: "payment", plank: "payment", label: "Payment", lineId: null, figure: card.terms.payment },
  ];
}

/** Which order a figure is chosen in when nothing has just changed (rates matter most). */
const FALLBACK: KeyedFigure["plank"][] = ["rate", "quantity", "payment", "delivery", "freight"];

/**
 * The figure for the big tile: the one whose words changed between the last card and this one
 * (when several changed at once, the most telling: rate, then quantity, payment, delivery, freight); otherwise the one shown before, if it still has a value;
 * otherwise the most telling figure with a value. null when nothing has been said yet.
 */
export function latestFigureKey(before: LiveCard | null, after: LiveCard, shown: string | null): string | null {
  const now = figuresOf(after);
  const old = new Map((before ? figuresOf(before) : []).map((f) => [f.key, f.figure.text]));
  const changed = now.filter((f) => f.figure.text !== null && before !== null && old.get(f.key) !== f.figure.text);
  if (changed.length > 0) {
    const rank = (f: KeyedFigure) => FALLBACK.indexOf(f.plank);
    return [...changed].sort((a, b) => rank(a) - rank(b))[0].key;
  }
  if (shown && now.some((f) => f.key === shown && f.figure.text !== null)) return shown;
  for (const plank of FALLBACK) {
    const found = now.filter((f) => f.plank === plank && f.figure.text !== null).at(-1);
    if (found) return found.key;
  }
  return null;
}

function stateOfFigures(figures: CardFigure[]): PlankState {
  const said = figures.filter((f) => f.text !== null);
  if (said.length === 0) return "empty";
  return said.length === figures.length && said.every((f) => f.state === "confirmed") ? "laid" : "confirming";
}

function joined(texts: (string | null)[]): string | null {
  const said = texts.filter((t): t is string => t !== null);
  if (said.length === 0) return null;
  return said.length === 1 ? said[0] : `${said[0]} +${said.length - 1}`;
}

/** The six planks. The plank of the latest figure, once laid, shows as just laid. */
export function planksOf(card: LiveCard, latest: string | null = null): Plank[] {
  const items = card.items;
  const product: Plank = {
    name: "product",
    label: PLANK_LABELS.product,
    text: joined(items.map((i) => i.label)),
    state: items.length === 0 ? "empty" : items.some((i) => i.unmatched) ? "confirming" : "laid",
  };
  const plank = (name: Exclude<PlankName, "product">, figures: CardFigure[]): Plank => ({
    name,
    label: PLANK_LABELS[name],
    text: joined(figures.map((f) => f.text)),
    state: stateOfFigures(figures),
  });
  const planks = [
    product,
    plank("quantity", items.map((i) => i.quantity)),
    plank("rate", items.map((i) => i.rate)),
    plank("freight", [card.terms.freight]),
    plank("delivery", [card.terms.delivery]),
    plank("payment", [card.terms.payment]),
  ];
  const latestPlank = latest ? figuresOf(card).find((f) => f.key === latest)?.plank : undefined;
  return planks.map((p) => (p.name === latestPlank && p.state === "laid" ? { ...p, state: "new" } : p));
}

export const laidCount = (planks: Plank[]) => planks.filter((p) => p.state === "laid" || p.state === "new").length;

/** "₹1,480 per box" → { figure: "₹1,480", unit: "per box" }; words without a leading number stay whole. */
export function splitFigure(text: string): { figure: string; unit: string } | null {
  const match = /^(₹\s?[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?)\s*(.*)$/.exec(text.trim());
  return match ? { figure: match[1], unit: match[2] } : null;
}

/** "lowered" / "raised" / "changed": compares the leading numbers of the old and new words. */
export function changeVerb(from: string, to: string): "lowered" | "raised" | "changed" {
  const number = (text: string) => {
    const match = /[\d,]+(?:\.\d+)?/.exec(text);
    return match ? Number(match[0].replace(/,/g, "")) : null;
  };
  const a = number(from);
  const b = number(to);
  if (a === null || b === null || a === b) return "changed";
  return b < a ? "lowered" : "raised";
}
