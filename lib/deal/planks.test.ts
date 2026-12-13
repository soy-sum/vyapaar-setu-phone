// The deal as a bridge: planks and the latest figure, read from the live card.
import { describe, expect, it } from "vitest";
import type { CardFigure, LiveCard } from "./card";
import { changeVerb, laidCount, latestFigureKey, planksOf, splitFigure } from "./planks";

const none: CardFigure = { text: null, state: "empty" };
const ok = (text: string): CardFigure => ({ text, state: "confirmed" });
const said = (text: string): CardFigure => ({ text, state: "confirming" });

function card(over: { items?: LiveCard["items"]; terms?: Partial<LiveCard["terms"]> } = {}): LiveCard {
  return {
    status: "drafting",
    version: 0,
    items: over.items ?? [],
    choices: [],
    terms: { freight: none, delivery: none, payment: none, dueInDays: null, gst: none, validityDays: 7, ...over.terms },
    totals: null,
    stillToAgree: [],
    readBack: null,
    private: { lines: [] },
  };
}
const line = (quantity: CardFigure, rate: CardFigure, over: Partial<LiveCard["items"][number]> = {}) => ({
  id: "l1", label: "E6013 3.15 mm", quantity, rate, amount: null, unmatched: false, ...over,
});

describe("planks", () => {
  it("are all empty before anything is said", () => {
    const planks = planksOf(card());
    expect(planks.map((p) => p.name)).toEqual(["product", "quantity", "rate", "freight", "delivery", "payment"]);
    expect(planks.every((p) => p.state === "empty")).toBe(true);
    expect(laidCount(planks)).toBe(0);
  });

  it("lay a plank only when its figure is confirmed; said but unsettled is confirming", () => {
    const planks = planksOf(card({ items: [line(ok("200 box"), said("₹1,480 per box"))], terms: { payment: ok("30 days credit") } }));
    expect(Object.fromEntries(planks.map((p) => [p.name, p.state]))).toEqual({
      product: "laid", quantity: "laid", rate: "confirming", freight: "empty", delivery: "empty", payment: "laid",
    });
    expect(laidCount(planks)).toBe(3);
  });

  it("an unmatched product is not laid until the seller picks it", () => {
    expect(planksOf(card({ items: [line(none, none, { unmatched: true, label: "Ador E99" })] }))[0]).toMatchObject({ state: "confirming", text: "Ador E99" });
  });

  it("shows the latest figure's plank as just laid", () => {
    const now = card({ items: [line(ok("200 box"), ok("₹1,480 per box"))] });
    expect(planksOf(now, "l1:rate").find((p) => p.name === "rate")?.state).toBe("new");
    expect(laidCount(planksOf(now, "l1:rate"))).toBe(3);
  });
});

describe("latest figure", () => {
  it("is the figure whose words just changed", () => {
    const before = card({ items: [line(ok("200 box"), said("₹1,500 per box"))] });
    const after = card({ items: [line(ok("200 box"), said("₹1,480 per box"))] });
    expect(latestFigureKey(before, after, "l1:quantity")).toBe("l1:rate");
  });

  it("when several change at once, picks the rate before delivery", () => {
    const before = card({ items: [line(ok("50 box"), none)] });
    const after = card({ items: [line(ok("50 box"), ok("₹1,480 per box"))], terms: { delivery: said("Kolkata"), freight: ok("To-pay") } });
    expect(latestFigureKey(before, after, null)).toBe("l1:rate");
  });

  it("stays on the figure shown when nothing changed", () => {
    const same = card({ items: [line(ok("200 box"), ok("₹1,480 per box"))] });
    expect(latestFigureKey(same, same, "l1:quantity")).toBe("l1:quantity");
  });

  it("on first look picks the rate, then quantity; null when nothing is said", () => {
    expect(latestFigureKey(null, card({ items: [line(ok("200 box"), ok("₹1,480 per box"))] }), null)).toBe("l1:rate");
    expect(latestFigureKey(null, card({ items: [line(ok("200 box"), none)] }), null)).toBe("l1:quantity");
    expect(latestFigureKey(null, card(), null)).toBeNull();
  });
});

describe("figure words", () => {
  it("split a leading number from its unit", () => {
    expect(splitFigure("₹1,480 per box")).toEqual({ figure: "₹1,480", unit: "per box" });
    expect(splitFigure("200 box")).toEqual({ figure: "200", unit: "box" });
    expect(splitFigure("Freight paid by buyer")).toBeNull();
  });

  it("say which way a figure moved", () => {
    expect(changeVerb("₹1,500 per box", "₹1,480 per box")).toBe("lowered");
    expect(changeVerb("200 box", "250 box")).toBe("raised");
    expect(changeVerb("Paid by you", "Paid by buyer")).toBe("changed");
  });
});
