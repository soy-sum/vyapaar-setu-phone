import { withDb } from "@/lib/finale/api";
import { todayInIndia } from "@/lib/finale/bill";
import { buildHome, firstBillGaps, quotationsFrom } from "@/lib/finale/home";
import { planksLaid } from "@/lib/finale/brief";

export const dynamic = "force-dynamic";

/** The seller's home (SPEC 14.8): To collect, To ping, this week's line, and first-bill readiness. */
export async function GET(request: Request) {
  return withDb(request, async (db) => {
    const [seller, deals, buyers, calls, products] = await Promise.all([db.seller(), db.deals(), db.buyers(), db.calls(), db.products()]);
    const home = buildHome({ deals, buyers, calls, today: todayInIndia() });
    const terms = new Map(deals.map((d) => [d.id, d.terms]));
    return {
      seller: { name: seller.name, business: seller.business_name ?? null, language: seller.language },
      home,
      /** Every quotation agreed on a call, by stage: waiting to be marked done → payment pending → paid. */
      quotations: quotationsFrom(deals, buyers),
      /** Mini plank bars on open deals (display only). */
      laid: Object.fromEntries([...home.toCollect, ...home.toPing].map((item) => [item.dealId, planksLaid(terms.get(item.dealId))])),
      firstBill: firstBillGaps(seller, products),
      buyers: buyers.length,
    };
  });
}
