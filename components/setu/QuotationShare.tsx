"use client";

// The quotation after the call, ready to share: the deal summary text in the buyer's language
// (or the seller's), with Copy, Download PDF and, on a phone, Share. The PDF is the draft bill
// (proforma invoice or estimate, by the seller's bill type), rendered from the agreed figures by
// the call server; downloading it changes nothing on the deal. Seller's app only: none of it
// holds her floor (the summary and the bill never do).

import { useEffect, useState } from "react";
import { problem, api, savedPasscode } from "@/lib/finale/client";
import type { DocumentRow } from "@/lib/finale/db";
import { LANGUAGES } from "@/lib/languages";

export interface ShareSource {
  dealId: string;
  title: string;
  buyer: { name: string; language: string };
  seller: { language?: string };
  documents: DocumentRow[];
  /** A PDF can be made: the deal has agreed lines. */
  pdf: boolean;
}

const nameOf = (code: string | undefined) => LANGUAGES.find((l) => l.code === code)?.name ?? "your language";
const firstName = (name: string) => name.split(/\s+/)[0] ?? name;
const fileName = (title: string) => `Quotation ${title}`.replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80) + ".pdf";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or no permission: select and copy from a hidden box.
    const box = document.createElement("textarea");
    box.value = text;
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  }
}

const BTN = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] border-[1.5px] px-3 text-[14px] font-semibold disabled:opacity-60";

export function QuotationShare({ source }: { source: ShareSource }) {
  const buyerFirst = firstName(source.buyer.name);
  const forBuyer = source.documents.filter((d) => d.kind === "summary" && d.recipient === "buyer").at(-1);
  const forSeller = source.documents.filter((d) => d.kind === "summary" && d.recipient === "seller").at(-1);
  const [mine, setMine] = useState(false);
  const [busy, setBusy] = useState<"pdf" | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 2500);
    return () => clearTimeout(timer);
  }, [done]);

  const shown = mine && forSeller ? forSeller : forBuyer ?? forSeller;
  const lang = shown === forSeller ? source.seller.language : source.buyer.language;
  if (!shown?.text && !source.pdf) return null;

  async function download() {
    setBusy("pdf");
    setError(null);
    // The PDF comes through the app's own server (it adds the passcode), then is saved from memory.
    const response = await fetch(`/api/setu/deals/${source.dealId}/bill`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-setu-passcode": savedPasscode() },
      body: JSON.stringify({ preview: true, ...(lang ? { lang } : {}) }),
    }).catch(() => null);
    setBusy(null);
    if (!response?.ok) {
      const json = (await response?.json().catch(() => null)) as { message?: string } | null;
      return setError(json?.message ?? "The PDF could not be made. Is the call server running?");
    }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName(source.title);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setDone("PDF downloaded");
  }

  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <section aria-label="Quotation" className="rounded-[16px] border border-border bg-surface px-3.5 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Quotation ready to share</h2>
        {forBuyer?.text && forSeller?.text && (
          <div role="group" aria-label="Language" className="flex gap-1 rounded-[10px] bg-border p-0.5 text-[13px]">
            {[{ on: !mine, label: `${buyerFirst}'s (${nameOf(source.buyer.language)})`, set: false }, { on: mine, label: `Yours (${nameOf(source.seller.language)})`, set: true }].map((o) => (
              <button key={o.label} type="button" aria-pressed={o.on} onClick={() => setMine(o.set)} className={`min-h-8 rounded-[8px] px-2.5 ${o.on ? "bg-surface font-semibold text-ink" : "text-ink-2"}`}>{o.label}</button>
            ))}
          </div>
        )}
      </div>

      {shown?.text && <p lang={shown.lang ?? undefined} className="mt-2 whitespace-pre-line rounded-[10px] bg-surface-2 px-3 py-2.5 text-[14px] leading-normal">{shown.text}</p>}

      <div className="mt-2.5 flex flex-wrap gap-2">
        {shown?.text && (
          <button type="button" className={`${BTN} border-primary text-primary`} onClick={async () => setDone((await copyText(shown.text!)) ? "Copied" : null)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h8" /></svg>
            Copy
          </button>
        )}
        {source.pdf && (
          <button type="button" className={`${BTN} border-primary bg-primary text-white`} disabled={busy !== null} onClick={() => void download()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
            {busy === "pdf" ? "Making PDF…" : "Download PDF"}
          </button>
        )}
        {canShare && shown?.text && (
          <button type="button" className={`${BTN} border-[#C9CFD8] text-ink`} onClick={() => void navigator.share({ title: source.title, text: shown.text! }).catch(() => {})}>Share</button>
        )}
        <span role="status" className="self-center text-[13px] font-semibold text-paid">{done}</span>
      </div>
      {source.pdf && <p className="mt-1.5 text-[12px] text-ink-2">The PDF is in {nameOf(lang)}, from the figures agreed on the call.</p>}
      {error && <p role="alert" className="mt-2 rounded-[10px] border border-danger px-3 py-2 text-[13px] text-danger">{error}</p>}
    </section>
  );
}

/** For the call page: loads the deal once it ended, then shows the share card. */
export function QuotationShareFor({ dealId }: { dealId: string }) {
  const [source, setSource] = useState<ShareSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    // The summary is saved a few seconds after the call ends: look again for up to half a minute.
    const load = async (tries: number) => {
      const r = await api<{ deal: { id: string; title: string; status: string }; buyer: { name: string; language: string }; seller: { language?: string }; documents: DocumentRow[]; draft: unknown }>(`/deals/${dealId}`);
      if (stop) return;
      if (!r.ok) return setError(problem(r));
      const hasSummary = r.data.documents.some((d) => d.kind === "summary");
      if (r.data.deal.status !== "drafting") setSource({ dealId, title: r.data.deal.title, buyer: r.data.buyer, seller: r.data.seller, documents: r.data.documents, pdf: r.data.draft !== null });
      if (!hasSummary && tries > 0) timer = setTimeout(() => void load(tries - 1), 3000);
    };
    void load(10);
    return () => { stop = true; clearTimeout(timer); };
  }, [dealId]);
  if (error) return null;
  return source ? <QuotationShare source={source} /> : null;
}
