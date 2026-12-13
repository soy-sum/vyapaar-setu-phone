import { invalid, readJson, withDb } from "@/lib/finale/api";
import { readPlace } from "@/lib/finale/place";
import { lineLabel, renderValue } from "@/lib/deal/lines";
import { CATALOGUE } from "@/lib/catalogue";
import { isOpenDeal } from "@/lib/finale/deal-status";
import { dealTotal, lastRatesFrom } from "@/lib/finale/home";
import { buyerBrief, planksLaid } from "@/lib/finale/brief";
import { engineItemFor } from "@/lib/finale/db";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Edits a buyer's city and state (the default delivery place, and IGST or CGST + SGST). */
export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const body = await readJson(request);
  return withDb(request, async (db) => {
    const patch = readPlace(body);
    if (Object.keys(patch).length === 0) throw invalid("Nothing to change.");
    const buyer = await db.buyer(id);
    // One seller for the demo; a buyer of another seller is not found.
    if (buyer.seller_id !== (await db.seller()).id) throw invalid("Buyer not found.");
    return db.updateBuyer(id, patch);
  });
}

/**
 * The buyer page (SPEC 14.8): his deals with status and amount, what he owes, the last rate per
 * product (seller only), and the open deals a new call may continue.
 */
export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  return withDb(request, async (db) => {
    const seller = await db.seller();
    const buyer = await db.buyer(id);
    if (buyer.seller_id !== seller.id) throw invalid("Buyer not found.");
    const [deals, products] = await Promise.all([db.deals(seller.id, buyer.id), db.products(seller.id)]);
    const rates = lastRatesFrom(deals);
    const label = (itemId: string) => {
      const item = CATALOGUE.find((c) => c.id === itemId);
      return item ? lineLabel({ product: item.grade, sizeMm: item.sizeMm } as never) : itemId;
    };
    return {
      buyer,
      deals: deals.map((deal) => ({ id: deal.id, title: deal.title, status: deal.status, total: dealTotal(deal), dueDate: deal.due_date, updatedAt: deal.updated_at, open: isOpenDeal(deal.status), laid: planksLaid(deal.terms) })),
      /** "Before you call", from past deals only (seller only). */
      brief: buyerBrief(deals),
      /** The seller's floor for each product she sold this buyer (seller only, never sent to him). */
      floors: Object.keys(rates).flatMap((itemId) => {
        const product = products.find((p) => engineItemFor(p)?.id === itemId);
        return product ? [{ label: label(itemId), floor: product.floor_price_paise / 100, unit: product.unit }] : [];
      }),
      owed: deals.filter((d) => d.status === "bill_sent").reduce((sum, d) => sum + (dealTotal(d) ?? 0), 0),
      lastRates: Object.entries(rates).map(([itemId, price]) => ({ label: label(itemId), rate: renderValue({ lineId: "", field: "price" }, price, "en-IN") })),
    };
  });
}
