// "Before you call" (DESIGN.md §5 Buyer, Connecting): a dark card of what the seller should know,
// computed only from past deals (lib/finale/brief.ts). A line without enough data is not shown.
// The seller's app only.

import { formatINR } from "@/lib/deal/format";
import type { BuyerBrief } from "@/lib/finale/brief";

const month = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "short", timeZone: "Asia/Kolkata" });

export function briefLines(brief: BuyerBrief): { label: string; text: string }[] {
  const lines: { label: string; text: string }[] = [];
  if (brief.lastDeal) lines.push({ label: "Last deal", text: `${brief.lastDeal.text}, in ${month(brief.lastDeal.at)}` });
  if (brief.settlesBelow !== null) lines.push({ label: "Bargaining", text: `Usually settles about ${formatINR(brief.settlesBelow)} below the first figure said` });
  if (brief.lateDays !== null) {
    const late = brief.lateDays === 0 ? "Pays on time" : `Pays ${brief.lateDays} day${brief.lateDays === 1 ? "" : "s"} late on average`;
    lines.push({ label: "Payment", text: `${late} · ${brief.overdueNow > 0 ? `${brief.overdueNow} bill${brief.overdueNow === 1 ? "" : "s"} overdue now` : "nothing overdue now"}` });
  }
  if (brief.rhythmDays !== null) {
    const every = brief.rhythmDays >= 14 ? `about every ${Math.round(brief.rhythmDays / 7)} weeks` : `about every ${brief.rhythmDays} days`;
    lines.push({ label: "Rhythm", text: `Orders ${every}${brief.nextDue ? " · next one is due now" : ""}` });
  }
  if (brief.freight) lines.push({ label: "Freight", text: brief.freight === "buyer" ? "Always to-pay (buyer bears freight)" : "Always paid by you" });
  return lines;
}

export function BeforeYouCall({ brief, buyer, dark = true }: { brief: BuyerBrief; buyer: string; dark?: boolean }) {
  const lines = briefLines(brief);
  const first = buyer.split(/\s+/)[0] ?? buyer;
  return (
    <section aria-label="Before you call" className={`rounded-[16px] px-4 py-3.5 ${dark ? "bg-ink text-white" : "border border-call-line bg-call-surface text-white"}`}>
      <h2 className="text-[15px] font-bold">Before you call</h2>
      {lines.length === 0 ? (
        <p className="mt-2 text-[14px] text-call-ink-2">Nothing to go on yet. After a few deals with {first}, Setu shows their habits here.</p>
      ) : (
        <dl className="mt-2.5 grid gap-2.5">
          {lines.map((line) => (
            <div key={line.label} className="flex gap-2.5">
              <dt className="w-[76px] shrink-0 pt-0.5 text-[12px] text-call-ink-2">{line.label}</dt>
              <dd className="text-[14px] leading-[1.45] tabular-nums">{line.text}</dd>
            </div>
          ))}
        </dl>
      )}
      {brief.deals > 0 && <p className="mt-3 border-t border-white/10 pt-2 text-[12px] text-call-ink-2">From your {brief.deals} deal{brief.deals === 1 ? "" : "s"} with {first} on Setu</p>}
    </section>
  );
}
