import { describe, expect, it } from "vitest";
import { buyerBrief, planksLaid } from "./brief";

const deal = (o: { status?: string; created: string; total?: number; rate?: number; first?: number; freight?: string; due?: string; paid?: string }) => ({
  status: (o.status ?? "paid") as never,
  created_at: `${o.created}T10:00:00Z`,
  updated_at: `${o.created}T10:00:00Z`,
  due_date: o.due ?? null,
  paid_at: o.paid ?? null,
  terms: {
    lines: [{ product: "E6013", sizeMm: 3.15, quantity: { unit: "box", amount: 40 }, price: { unit: "per_box", amount: o.rate ?? 1460 } }],
    terms: { freightPaidBy: o.freight ?? "buyer" },
    totals: { total: o.total ?? 68912 },
    changes: o.first ? [{ ref: { lineId: "line-1", field: "price" }, from: { unit: "per_box", amount: o.first }, to: { unit: "per_box", amount: o.rate }, by: "buyer" }] : [],
  },
});

const NOW = new Date("2026-12-13T06:00:00Z");

describe("buyerBrief", () => {
  it("leaves every line out without agreed deals", () => {
    const brief = buyerBrief([deal({ status: "drafting", created: "2026-12-01" })], NOW);
    expect(brief).toMatchObject({ deals: 0, since: null, yearTotal: 0, lateDays: null, lastDeal: null, settlesBelow: null, rhythmDays: null, nextDue: false, freight: null });
  });

  it("works out the brief from past deals only", () => {
    const brief = buyerBrief([
      deal({ created: "2026-06-10", first: 1500, rate: 1480, due: "2026-07-10", paid: "2026-07-20T09:00:00Z" }),
      deal({ created: "2026-07-25", first: 1480, rate: 1460, due: "2026-08-25", paid: "2026-09-02T09:00:00Z" }),
      deal({ created: "2026-09-05", rate: 1460, due: "2026-10-05", paid: "2026-10-05T09:00:00Z" }),
      deal({ created: "2026-10-20", status: "bill_sent", rate: 1460, total: 87320, due: "2026-11-20" }),
      deal({ created: "2026-12-12", status: "drafting" }),
    ], NOW);
    expect(brief.deals).toBe(4);
    expect(brief.since).toBe("2026-06-10T10:00:00Z");
    expect(brief.yearTotal).toBe(68912 * 3 + 87320);
    expect(brief.lateDays).toBe(6); // 10, 8 and 0 days late
    expect(brief.overdueNow).toBe(1);
    expect(brief.lastDeal?.text).toBe("40 box E6013 3.15 mm at ₹1,460 per box");
    expect(brief.settlesBelow).toBe(20);
    expect(brief.rhythmDays).toBe(44);
    expect(brief.nextDue).toBe(true);
    expect(brief.freight).toBe("buyer");
  });

  it("says nothing about freight when deals differ", () => {
    const brief = buyerBrief([deal({ created: "2026-10-01", freight: "buyer" }), deal({ created: "2026-11-01", freight: "seller" })], NOW);
    expect(brief.freight).toBeNull();
    expect(brief.rhythmDays).toBeNull();
  });
});

describe("planksLaid", () => {
  it("counts the six planks a saved deal has", () => {
    expect(planksLaid(null)).toBe(0);
    expect(planksLaid({ lines: [{ product: null, quantity: { unit: "kg", amount: 200 }, price: { unit: "per_kg", amount: 30 } }], terms: { freightPaidBy: "buyer", paymentTerms: "advance", deliveryDays: null } })).toBe(4);
    expect(planksLaid({ lines: [{ product: "E6013", quantity: {}, price: {} }], terms: { freightPaidBy: "buyer", deliveryDays: 7, creditDays: 30 } })).toBe(6);
  });
});
