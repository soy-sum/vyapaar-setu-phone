"use client";

// The live call screen (DESIGN.md §5, mockups design/Main, CallRate, Bridge): the call is the
// star. Dark and full screen. On a phone, half the screen is one tile with the latest figure; at
// 1024 px and wider it is the "Bridge": seller · the arch with the latest figure on it · buyer,
// with the planks below. Display only: everything here is read from the live card and the turns
// the app already polls. The seller's app only: private lines hold her floor and never go to the buyer.

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { CardFigure, LiveCard } from "@/lib/deal/card";
import { floorGapText } from "@/lib/deal/card";
import { formatINR } from "@/lib/deal/format";
import { changeVerb, figuresOf, laidCount, latestFigureKey, planksOf, splitFigure, type KeyedFigure, type Plank } from "@/lib/deal/planks";
import { api, problem } from "@/lib/finale/client";
import type { TurnRow } from "@/lib/finale/db";
import { LANGUAGES } from "@/lib/languages";
import { SetuLogo, SetuMark } from "./Logo";
import { Stamp } from "./parts";
import { ReadBack, wordsSinceReadBack } from "./ReadBack";
import { talkLine, type LiveData } from "./QuotationCard";

/** The seller's own controls, on a call from the app (a phone call has none: she has her phone). */
export interface AppControls {
  muted: boolean;
  onMute: (muted: boolean) => void;
  onHangup: () => void;
}

interface Props {
  callId: string;
  live: LiveData;
  turns: TurnRow[];
  startedAt: string;
  ended: boolean;
  seller: { name: string; language: string | null; place?: string | null };
  buyer: { name: string; language: string; city?: string | null };
  app?: AppControls;
  behind: boolean;
  onBehind: (on: boolean) => void;
  /** "Behind the call", when on. */
  panel: ReactNode;
  /** The full quotation sheet. */
  sheet: ReactNode;
  onMinimise: () => void;
}

const languageOf = (code: string | null | undefined) => LANGUAGES.find((l) => l.code === code);
const nameOf = (code: string | null | undefined) => languageOf(code)?.name ?? "their language";
const nativeOf = (code: string | null | undefined) => languageOf(code)?.native ?? "";
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const firstName = (name: string) => name.split(/\s+/)[0] ?? name;
const lastOf = (turns: TurnRow[], test: (t: TurnRow) => boolean, skip = 0) => [...turns].reverse().filter(test)[skip] ?? null;

function useClock(since: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/* ── Small parts ─────────────────────────────────────────────── */

const Lock = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="shrink-0">
    <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

/** Light indigo circle with a dark tick: the engine checked this figure. */
const Seal = () => (
  <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden className="shrink-0">
    <circle cx="10" cy="10" r="9" className="fill-call-accent" />
    <path d="M6 10.5l2.6 2.6L14 7.6" fill="none" stroke="#0F1115" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Wave = () => (
  <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden className="shrink-0">
    <g className="stroke-call-accent" strokeWidth="3" strokeLinecap="round"><line x1="3" y1="6" x2="3" y2="12" /><line x1="9" y1="2" x2="9" y2="16" /><line x1="15" y1="5" x2="15" y2="13" /><line x1="21" y1="8" x2="21" y2="10" /></g>
  </svg>
);

function StateMark({ figure }: { figure: CardFigure }) {
  if (figure.state === "confirmed") return <span className="flex items-center gap-1.5 text-[13px] font-semibold text-call-accent"><Seal />Checked</span>;
  if (figure.state === "checking") return <span className="text-[13px] font-semibold text-call-private-ink">Setu is checking…</span>;
  return <span className="rounded-[8px] border border-dashed border-call-accent px-2 text-[13px] font-semibold text-call-accent">confirming…</span>;
}

/** "Rate per box" / "Quantity": the tile's label; a rate's unit goes into the label. */
function tileLabel(latest: KeyedFigure): string {
  const text = latest.figure.text ?? "";
  const unit = splitFigure(text)?.unit ?? "";
  const base = latest.plank === "rate" && unit.startsWith("per ") ? `Rate ${unit}` : latest.label.split(" · ")[0];
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function Changed({ figure, by, size }: { figure: CardFigure; by: (party: "seller" | "buyer") => string; size: "tile" | "arch" }) {
  if (!figure.changed || figure.text === null) return null;
  const from = splitFigure(figure.changed.from)?.figure ?? figure.changed.from;
  const verb = `${changeVerb(figure.changed.from, figure.text)} by ${by(figure.changed.by)}`;
  return size === "tile"
    ? <p className="mt-2.5 flex items-center gap-2.5 text-[18px] text-call-ink-2"><s>{from}</s><span className="text-[15px]">{verb}</span></p>
    : <p className="mt-1.5 text-[17px] text-call-ink-2"><s>{from}</s> · {verb}</p>;
}

/** "Floor ₹1,400 / box": her floor in words, for the private lines. */
const floorText = (line: LiveCard["private"]["lines"][number]) =>
  line.floor === null ? null : `floor ${formatINR(line.floor)}${line.unit ? ` / ${line.unit.replace("per_", "")}` : ""}`;

/** Only you see this: her floor and the gap, for a rate on the tile. */
function FloorChip({ card, latest }: { card: LiveCard; latest: KeyedFigure | null }) {
  if (!latest || latest.plank !== "rate") return null;
  const line = card.private.lines.find((l) => l.id === latest.lineId);
  if (!line || line.floor === null) return null;
  const below = line.aboveFloor !== null && line.aboveFloor < 0;
  return (
    <p className={`mt-3 inline-flex flex-wrap items-center gap-1.5 self-start rounded-[10px] bg-call-private px-2.5 py-1 text-[14px] font-semibold ${below ? "text-[#FFB4AB]" : "text-call-private-ink"}`}>
      <Lock size={14} /><span className="sr-only">Only you see this: </span>
      <span>{floorText(line)!.replace(/^f/, "F")}</span>
      {line.aboveFloor !== null && <span>· {floorGapText(line.aboveFloor)}</span>}
    </p>
  );
}

/** The big figure: digits roll in when they change (motion 1). */
function BigFigure({ text, size }: { text: string; size: "phone" | "arch" }) {
  const parts = splitFigure(text);
  const shown = parts?.figure ?? text;
  const cls = size === "arch" ? "text-[84px] xl:text-[112px]" : shown.length <= 4 ? "text-[132px] leading-[0.9]" : "text-[88px]";
  return (
    <span key={text} className={`block animate-digits-in font-bold leading-none tracking-[-0.03em] ${parts ? cls : "text-[34px] leading-tight tracking-normal"}`}>
      {shown}
    </span>
  );
}

/** Phone plank strip: four compact tiles (Product, Qty, Rate, Payment), as in the mockups. */
function PhonePlanks({ planks }: { planks: Plank[] }) {
  const four = (["product", "quantity", "rate", "payment"] as const).map((name) => planks.find((p) => p.name === name)!);
  return (
    <section aria-label="Deal so far">
      <p className="text-[13px] font-semibold text-call-ink-2">Deal so far · {laidCount(planks)} of 6 laid</p>
      <ol className="mt-2 grid grid-cols-4 gap-1.5">
        {four.map((plank) => {
          const label = plank.name === "quantity" ? "Qty" : plank.label;
          const value = plank.text === null ? "—" : plank.name === "rate" ? splitFigure(plank.text)?.figure ?? plank.text : plank.name === "product" ? plank.text.split(" ")[0] : plank.text;
          const laid = plank.state === "laid" || plank.state === "new";
          return (
            <li
              key={plank.name}
              className={`relative overflow-hidden rounded-[12px] ${laid ? "bg-call-surface px-2.5 py-2" : `border-[1.5px] border-dashed px-[9px] py-[7px] ${plank.state === "confirming" ? "border-call-accent" : "border-call-dash"}`}`}
            >
              {plank.state === "new" && <span key={plank.text} aria-hidden className="absolute inset-0 origin-left animate-plank-fill bg-call-plank-new" />}
              <span className={`relative block text-[11px] ${plank.state === "new" ? "text-call-on-plank" : plank.state === "confirming" ? "text-call-accent" : "text-call-ink-2"}`}>{label}</span>
              <span className={`relative block truncate text-[14px] ${plank.text === null ? "text-call-muted" : "font-semibold"}`}>{value}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Bridge plank strip: six tiles; laid = filled with an accent bar, just laid = brighter (motion 2). */
function WidePlanks({ planks }: { planks: Plank[] }) {
  return (
    <ol className="mt-2.5 grid grid-cols-6 gap-1.5">
      {planks.map((plank) => {
        const laid = plank.state === "laid" || plank.state === "new";
        const box = plank.state === "new" ? "border-t-4 border-white bg-call-plank px-3 py-2.5"
          : laid ? "border-t-4 border-call-accent bg-call-plank px-3 py-2.5"
            : `border-2 border-dashed px-2.5 py-2 ${plank.state === "confirming" ? "border-call-accent" : "border-call-dash"}`;
        const label = plank.state === "new" ? `${plank.label} · just laid` : plank.state === "confirming" ? `${plank.label} · confirming…` : plank.label;
        return (
          <li key={plank.name} className={`relative overflow-hidden rounded-[8px] ${box}`}>
            {plank.state === "new" && <span key={plank.text} aria-hidden className="absolute inset-0 origin-left animate-plank-fill bg-call-plank-new" />}
            <span className={`relative block text-[12px] ${plank.state === "new" ? "text-call-on-plank" : plank.state === "confirming" ? "text-call-accent" : "text-call-ink-2"}`}>{label}</span>
            <span className={`relative block truncate text-[16px] ${plank.text === null ? "text-call-muted" : "font-semibold"}`}>{plank.text ?? "Not discussed yet"}</span>
          </li>
        );
      })}
    </ol>
  );
}

function RoundButton({ label, onClick, danger, pressed, children }: { label: string; onClick: () => void; danger?: boolean; pressed?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
        className={`grid size-[60px] place-items-center rounded-full ${danger ? "bg-end" : pressed ? "bg-white text-call-bg" : "bg-call-line"}`}
      >
        {children}
      </button>
      <span className="text-[12px] text-call-ink-2">{label}</span>
    </div>
  );
}

const MicGlyph = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
);
const SheetGlyph = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></svg>
);
const EndGlyph = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ transform: "rotate(135deg)" }}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
);

/* ── The screen ──────────────────────────────────────────────── */

export function LiveCall({ callId, live, turns, startedAt, ended, seller, buyer, app, behind, onBehind, panel, sheet, onMinimise }: Props) {
  const { card } = live;
  const clock = useClock(startedAt);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The figure on the tile / arch: the one that just changed.
  const before = useRef<LiveCard | null>(null);
  const [latestKey, setLatestKey] = useState<string | null>(() => latestFigureKey(null, card, null));
  useEffect(() => {
    setLatestKey((shown) => latestFigureKey(before.current, card, shown));
    before.current = card;
  }, [card]);

  // Full screen: the page behind does not scroll.
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = old; };
  }, []);

  const latest = figuresOf(card).find((f) => f.key === latestKey) ?? null;
  const planks = planksOf(card, latestKey);
  const by = (party: "seller" | "buyer") => (party === "seller" ? "you" : firstName(buyer.name));
  const sellerLang = seller.language ?? lastOf(turns, (t) => t.speaker === "seller")?.lang ?? null;
  const buyerFirst = firstName(buyer.name);
  const sellerFirst = firstName(seller.name);

  const shared = turns.filter((t) => t.visibility === "shared" && t.original_text);
  const lastShared = lastOf(shared, (t) => t.speaker === "seller" || t.speaker === "buyer");
  const buyerSaid = lastOf(shared, (t) => t.speaker === "buyer");
  const buyerSaidBefore = lastOf(shared, (t) => t.speaker === "buyer", 1);
  const sellerSaid = lastOf(shared, (t) => t.speaker === "seller");
  const privateNote = lastOf(turns, (t) => t.visibility === "seller_only");
  const unmatched = card.items.filter((i) => i.unmatched);
  const canConfirm = !ended && card.status === "reading_back" && card.readBack?.seller === null;
  const readingBack = card.status !== "drafting";
  const agreed = card.status === "agreed_on_call";

  /** "You said it · Setu is passing it on in Bengali", else what Setu is doing. */
  const doing = (() => {
    const { phase, speaker } = live.talk;
    if (!ended && (phase === "interpreting" || phase === "speaking") && speaker) {
      const toLang = nameOf(speaker === "seller" ? buyer.language : sellerLang);
      return `${speaker === "seller" ? "You" : buyerFirst} said it · Setu is passing it on in ${toLang}`;
    }
    return talkLine(live.talk, buyerFirst, ended);
  })();

  // Motion 3: one short buzz when both said yes (the read-back screen buzzes on a phone).
  const buzzed = useRef(card.status === "agreed_on_call");
  useEffect(() => {
    if (card.status === "agreed_on_call" && !buzzed.current) {
      buzzed.current = true;
      if (window.matchMedia("(min-width: 1024px)").matches) navigator.vibrate?.(30);
    }
  }, [card.status]);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    const result = await api(`/calls/${callId}/tap`, { method: "POST", body: { kind: "confirm", version: card.version } });
    if (!result.ok) setError(problem(result));
    setBusy(false);
  };

  /** One private line: a floor gap (below-floor first), else Setu's latest note to her, else a last rate. */
  const insightFor = (skipLine: string | null) => {
    const others = card.private.lines.filter((l) => l.id !== skipLine);
    const rate = others.find((l) => l.aboveFloor !== null && l.aboveFloor < 0)
      ?? (privateNote ? undefined : others.find((l) => l.floor !== null || l.lastRate));
    if (rate) return `${rate.label}: ${[floorText(rate), rate.aboveFloor !== null ? floorGapText(rate.aboveFloor) : null, rate.lastRate ? `last time ${rate.lastRate}` : null].filter(Boolean).join(" · ")}`;
    return privateNote?.original_text ?? null;
  };
  // Phone: the tile already shows the floor for a rate on it, so this line says something else.
  const insight = insightFor(latest?.plank === "rate" ? latest.lineId : null);
  // Bridge (often on a projector): the floor stays in the seller's panel, never under the arch.
  const bridgeInsight = insightFor(null);

  const heard = lastShared?.translated_text
    ? { who: lastShared.speaker === "seller" ? `${buyerFirst} hears` : "You hear", text: lastShared.translated_text, lang: lastShared.speaker === "seller" ? buyer.language : sellerLang }
    : null;

  const liveMark = ended
    ? <span className="text-[12px] font-semibold text-call-ink-2">Ended</span>
    : <span className="flex items-center gap-1.5 text-[12px] font-semibold text-call-live"><span aria-hidden className="size-2 rounded-full bg-call-live" />Live</span>;
  const behindToggle = (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap text-[13px] font-semibold text-call-ink-2">
      <input type="checkbox" checked={behind} onChange={(e) => onBehind(e.target.checked)} className="size-4 accent-call-accent" />
      Behind the call
    </label>
  );
  const minimise = (
    <button type="button" onClick={onMinimise} aria-label="Minimise the call screen" className="grid size-11 place-items-center rounded-[10px] text-call-ink-2 hover:text-white">
      <svg viewBox="0 0 20 20" className="size-5" aria-hidden><path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
  const confirmButton = canConfirm && (
    <button type="button" className="min-h-14 w-full rounded-[14px] bg-call-plank-new px-5 text-[17px] font-semibold text-white" disabled={busy} onClick={() => void confirm()}>
      {busy ? "Confirming…" : "Confirm: counts as your yes"}
    </button>
  );
  const pickNotice = unmatched.length > 0 && !ended && (
    <button type="button" onClick={() => setSheetOpen(true)} className="flex min-h-11 w-full items-center gap-2 rounded-[14px] bg-call-private px-3 py-2 text-left text-[14px] text-call-private-ink-2">
      <span className="text-call-private-ink"><Lock /></span>
      <span>Which product is “{unmatched[0].label}”? Tap to pick it. The call goes on.</span>
    </button>
  );
  const errorLine = error && <p role="alert" className="rounded-[10px] bg-end/20 px-3 py-2 text-[15px]">{error}</p>;
  const privateStrip = (text: string | null, who: string) => text && (
    <div className="flex gap-2.5 rounded-[14px] bg-call-private px-3 py-2.5 text-call-private-ink">
      <span className="mt-0.5"><Lock size={18} /></span>
      <p className="text-[13px] leading-[1.45] text-call-private-ink-2"><b className="text-call-private-ink">{who}</b> · {text}</p>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-call-bg text-white" role="region" aria-label="Live call">
      {/* ── Phone: read-back, once Setu reads the terms back ───── */}
      {readingBack && (
        <div className="flex min-h-full flex-col bg-bg lg:hidden">
          <ReadBack
            live={live}
            turns={turns}
            seller={{ language: sellerLang }}
            buyer={buyer}
            clock={clock}
            ended={ended}
            canConfirm={canConfirm}
            busy={busy}
            onConfirm={() => void confirm()}
            onEnd={app?.onHangup}
            error={error}
          />
        </div>
      )}

      {/* ── Phone (Main, CallRate) ─────────────────────────────── */}
      <div className={`mx-auto min-h-full max-w-[430px] flex-col px-4 pb-[22px] pt-[18px] lg:hidden ${readingBack ? "hidden" : "flex"}`}>
        <header className="flex items-center gap-3">
          <SetuMark size={20} light className="shrink-0" />
          <div aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-call-line text-[16px] font-semibold">{initials(buyer.name)}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-semibold leading-tight">{buyer.name}</p>
            <p className="text-[13px] text-call-ink-2">{buyer.city ? `${buyer.city} · ` : ""}hears <span lang={buyer.language}>{nativeOf(buyer.language) || nameOf(buyer.language)}</span></p>
          </div>
          <div className="text-right">
            <div className="flex justify-end">{liveMark}</div>
            <p className="text-[14px] tabular-nums text-call-ink-2">{clock}</p>
          </div>
          {minimise}
        </header>

        <p className="mt-3.5 flex items-center gap-2.5 text-[14px] text-call-ink-soft" aria-live="polite"><Wave />{doing}</p>

        <section aria-label="Latest figure" aria-live="polite" className="mt-3.5 flex min-h-[340px] flex-col rounded-[24px] border border-call-line bg-call-surface p-5">
          {latest?.figure.text ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[14px] font-semibold text-call-ink-2">{tileLabel(latest)}</p>
                <StateMark figure={latest.figure} />
              </div>
              <div className="flex flex-1 flex-col justify-center py-2">
                <BigFigure text={latest.figure.text} size="phone" />
                {latest.plank === "quantity" && splitFigure(latest.figure.text)?.unit && <p className="mt-1.5 text-[34px] font-semibold leading-tight">{splitFigure(latest.figure.text)!.unit}</p>}
                {latest.plank === "quantity" && <p className="mt-1 text-[16px] text-call-ink-2">{card.items.find((i) => i.id === latest.lineId)?.label}</p>}
                <Changed figure={latest.figure} by={by} size="tile" />
                <FloorChip card={card} latest={latest} />
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col justify-center">
              <p className="text-[22px] leading-snug text-call-ink-2">The latest quantity, rate or term shows here, large, as soon as it is said.</p>
            </div>
          )}
          {heard && (
            <div className="flex items-baseline justify-between gap-4 border-t border-call-line pt-3">
              <p className="shrink-0 text-[13px] text-call-ink-2">{heard.who}</p>
              <p lang={heard.lang ?? undefined} className="line-clamp-2 text-right text-[20px] font-semibold leading-snug">{heard.text}</p>
            </div>
          )}
        </section>

        <div className="mt-3.5"><PhonePlanks planks={planks} /></div>
        <div className="mt-3 grid gap-2">
          {pickNotice}
          {privateStrip(insight, "Only you see this")}
          {errorLine}
        </div>

        <div className="mt-2">{behindToggle}</div>
        {panel && <div className="setu-app rounded-[16px] text-ink">{panel}</div>}

        <div className="flex-1" />
        <div className="sticky bottom-0 -mx-4 mt-4 grid gap-3 bg-call-bg px-4 pb-1 pt-3">
          {confirmButton}
          <div className={`flex items-start px-2 ${app ? "justify-between" : "justify-center"}`}>
            {app && <RoundButton label={app.muted ? "Unmute" : "Mute"} pressed={app.muted} onClick={() => app.onMute(!app.muted)}><MicGlyph /></RoundButton>}
            <RoundButton label="Quotation" onClick={() => setSheetOpen(true)}><SheetGlyph /></RoundButton>
            {app && !ended && <RoundButton label="End" danger onClick={app.onHangup}><EndGlyph /></RoundButton>}
          </div>
        </div>
      </div>

      {/* ── Laptop / projector: the Bridge ─────────────────────── */}
      <div className="hidden min-h-full flex-col px-7 pb-6 pt-5 lg:flex">
        <header className="flex items-center gap-3.5">
          <SetuLogo size={28} light />
          <div className="flex flex-1 items-center justify-center gap-2.5 text-[15px] text-call-ink-2">
            {ended ? <span className="font-semibold">Call ended</span> : <span className="flex items-center gap-1.5 font-semibold text-call-live"><span aria-hidden className="size-2 rounded-full bg-call-live" />Live deal call</span>}
            <span className="tabular-nums">{clock}</span>
          </div>
          {behindToggle}
          <button type="button" className="h-11 whitespace-nowrap rounded-full border border-call-line px-5 text-[15px] font-semibold" onClick={() => setSheetOpen(true)}>Quotation</button>
          {app && <button type="button" aria-pressed={app.muted} className={`h-11 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold ${app.muted ? "bg-white text-call-bg" : "border border-call-line"}`} onClick={() => app.onMute(!app.muted)}>{app.muted ? "Unmute" : "Mute"}</button>}
          {app && !ended && <button type="button" className="h-11 whitespace-nowrap rounded-full bg-end px-5 text-[15px] font-semibold" onClick={app.onHangup}>End call</button>}
          {minimise}
        </header>

        <div className="relative mt-[18px] grid flex-1 grid-cols-[minmax(240px,330px)_minmax(0,1fr)_minmax(240px,330px)]">
          {/* Seller */}
          <section aria-label={`${seller.name}, speaks ${nameOf(sellerLang)}`} className="z-[1] flex flex-col rounded-[22px] border border-call-line bg-call-surface p-5">
            <div className="flex items-center gap-3">
              <div aria-hidden className="grid size-12 place-items-center rounded-full bg-call-plank-new font-bold">{initials(seller.name)}</div>
              <div>
                <p className="text-[17px] font-semibold leading-tight">{sellerFirst} · seller</p>
                {seller.place && <p className="text-[13px] text-call-ink-2">{seller.place}</p>}
              </div>
            </div>
            <p lang={sellerLang ?? undefined} className="mt-3 self-start rounded-[12px] bg-call-line px-3 py-0.5 text-[14px] font-semibold">{nativeOf(sellerLang)}</p>
            <p className="mt-[22px] text-[13px] text-call-ink-2">Hears from {buyerFirst}</p>
            {buyerSaid?.translated_text
              ? <p lang={sellerLang ?? undefined} className="mt-1 text-[26px] font-semibold leading-[1.35]">{buyerSaid.translated_text}</p>
              : <p className="mt-1 text-[17px] text-call-muted">Nothing yet.</p>}
            {buyerSaidBefore?.translated_text && <p lang={sellerLang ?? undefined} className="mt-3.5 text-[15px] leading-[1.45] text-call-muted">{buyerSaidBefore.translated_text}</p>}
            <div className="flex-1" />
            <div className="mt-4 grid gap-2">
              {pickNotice}
              {privateStrip(bridgeInsight, `Only ${sellerFirst} sees this`)}
            </div>
          </section>

          {/* The arch */}
          <div className="relative flex flex-col items-center px-4">
            <p className="z-[1] mt-3.5 flex items-center gap-2.5 text-[15px] text-call-ink-soft" aria-live="polite"><Wave />{doing}</p>
            <section aria-label="Latest figure" className="relative z-[1] mt-[34px] rounded-[26px] border-2 border-call-plank-new bg-call-bg px-6 pb-5 xl:px-[34px] pt-[18px] text-center shadow-[0_0_0_10px_var(--color-call-bg)]">
              {latest?.figure.text ? (
                <>
                  <div className="flex items-center justify-center gap-2 text-[15px] font-semibold text-call-ink-2">{tileLabel(latest)}{latest.figure.state === "confirmed" ? <Seal /> : <StateMark figure={latest.figure} />}</div>
                  <div className="mt-1"><BigFigure text={latest.figure.text} size="arch" /></div>
                  {latest.plank === "quantity" && splitFigure(latest.figure.text)?.unit && <p className="text-[22px] font-semibold">{splitFigure(latest.figure.text)!.unit}</p>}
                  <Changed figure={latest.figure} by={by} size="arch" />
                </>
              ) : (
                <p className="py-6 text-[22px] text-call-ink-2">The latest figure sits here, on the bridge.</p>
              )}
              {agreed && <Stamp dark className="absolute -bottom-7 -right-10" />}
            </section>
            <svg aria-hidden width="620" height="220" viewBox="0 0 620 220" className="relative z-0 -mt-[64px] h-auto w-full max-w-[620px]">
              <path d="M0 200 Q310 -40 620 200" fill="none" className={agreed ? "stroke-call-accent transition-[stroke] duration-300" : "stroke-call-plank-new"} strokeWidth={agreed ? 6 : 4} strokeDasharray={card.status === "reading_back" ? "14 10" : undefined} />
              <g className="stroke-call-plank" strokeWidth="2">
                <line x1="90" y1="128" x2="90" y2="200" /><line x1="170" y1="86" x2="170" y2="200" /><line x1="250" y1="66" x2="250" y2="200" /><line x1="370" y1="66" x2="370" y2="200" /><line x1="450" y1="86" x2="450" y2="200" /><line x1="530" y1="128" x2="530" y2="200" />
              </g>
              <line x1="0" y1="200" x2="620" y2="200" className="stroke-call-dash" strokeWidth="3" />
            </svg>
            {lastShared?.translated_text && (
              <div className="z-[1] mt-3 flex max-w-full items-center gap-3.5 rounded-[12px] bg-call-bg px-3.5 py-1">
                <p lang={(lastShared.speaker === "seller" ? lastShared.lang : sellerLang) ?? undefined} className="line-clamp-2 text-[18px] font-semibold">
                  {lastShared.speaker === "seller" ? lastShared.original_text : lastShared.translated_text}
                </p>
                <svg width="34" height="14" viewBox="0 0 34 14" aria-hidden className="shrink-0"><path d="M2 7h30M26 2l6 5-6 5M8 2L2 7l6 5" fill="none" className="stroke-call-accent" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <p lang={buyer.language} className="line-clamp-2 text-[18px] font-semibold">
                  {lastShared.speaker === "seller" ? lastShared.translated_text : lastShared.original_text}
                </p>
              </div>
            )}
            {readingBack && (
              <div className="z-[1] mt-4 grid w-full max-w-md grid-cols-2 gap-2.5" aria-live="polite">
                {(["seller", "buyer"] as const).map((party) => {
                  const answer = card.readBack?.[party] ?? null;
                  const words = wordsSinceReadBack(turns, live.events, party);
                  return (
                    <div key={party} className={`rounded-[14px] bg-call-surface px-3 py-2.5 ${answer === true ? "border-[1.5px] border-call-accent" : answer === false ? "border-[1.5px] border-end" : "border-[1.5px] border-dashed border-call-dash"}`}>
                      <p className="text-[13px] text-call-ink-2">{party === "seller" ? sellerFirst : buyerFirst}</p>
                      <p className="flex items-center gap-1.5 text-[16px] font-semibold">{answer === true && <Seal />}{answer === null ? "Waiting…" : answer ? (party === "seller" ? "Confirmed" : "Said yes") : "Wants a change"}</p>
                      {words && <p lang={words.lang ?? undefined} className="truncate text-[12px] text-call-ink-2">“{words.text}”</p>}
                    </div>
                  );
                })}
              </div>
            )}
            {card.status === "reading_back" && <p className="z-[1] mt-2 text-[14px] text-call-ink-2">Setu is reading the final terms to both of you</p>}
            <div className="z-[1] mt-5 w-full max-w-md">{confirmButton}</div>
            <div className="z-[1] mt-2 w-full max-w-md">{errorLine}</div>
          </div>

          {/* Buyer */}
          <section aria-label={`${buyer.name}, speaks ${nameOf(buyer.language)}`} className="z-[1] flex flex-col rounded-[22px] border border-call-line bg-call-surface p-5">
            <div className="flex items-center gap-3">
              <div aria-hidden className="grid size-12 place-items-center rounded-full bg-call-line font-bold">{initials(buyer.name)}</div>
              <div>
                <p className="text-[17px] font-semibold leading-tight">{buyerFirst} · buyer</p>
                <p className="text-[13px] text-call-ink-2">{[buyer.name !== buyerFirst ? buyer.name : null, buyer.city].filter(Boolean).join(", ")}</p>
              </div>
            </div>
            <p lang={buyer.language} className="mt-3 self-start rounded-[12px] bg-call-line px-3 py-0.5 text-[14px] font-semibold">{nativeOf(buyer.language)}</p>
            <p className="mt-[22px] text-[13px] text-call-ink-2">Said, in {nameOf(buyer.language)}</p>
            {buyerSaid?.original_text
              ? <p lang={buyer.language} className="mt-1 text-[26px] font-semibold leading-[1.35]">{buyerSaid.original_text}</p>
              : <p className="mt-1 text-[17px] text-call-muted">Nothing yet.</p>}
            {sellerSaid?.translated_text && (
              <p className="mt-3.5 text-[15px] leading-[1.45] text-call-muted">
                <span className="block text-[12px]">Heard last</span>
                <span lang={buyer.language}>{sellerSaid.translated_text}</span>
              </p>
            )}
            <div className="flex-1" />
            <p className="mt-4 rounded-[14px] border border-dashed border-call-dash px-3 py-2.5 text-[14px] leading-[1.45] text-call-ink-2">{buyerFirst} never hears {sellerFirst}&apos;s floor or Setu&apos;s private notes.</p>
          </section>
        </div>

        <section aria-label="The deal so far" className="mt-[18px]">
          <div className="flex items-baseline justify-between">
            <p className="text-[14px] font-semibold text-call-ink-2">The deal so far · {laidCount(planks)} of 6 planks laid</p>
            {card.totals && (
              <p className="text-[15px] tabular-nums text-call-ink-2">
                Total so far <b className="ml-1.5 text-[24px] text-white">{formatINR(card.totals.total)}</b>{" "}
                {card.totals.inclusive ? "GST included" : card.totals.gstType === "igst" ? "incl. IGST" : card.totals.gstType === "cgst_sgst" ? "incl. CGST + SGST" : "incl. GST"}
              </p>
            )}
          </div>
          <WidePlanks planks={planks} />
        </section>
        {panel && <div className="setu-app mt-5 rounded-[16px] text-ink">{panel}</div>}
      </div>

      {/* The full quotation sheet */}
      {sheetOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 sm:items-center" role="dialog" aria-modal="true" aria-label="Quotation">
          <div className="setu-app max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[16px] bg-bg p-3 sm:rounded-[16px]">
            <div className="flex justify-end">
              <button type="button" className="min-h-11 rounded-[10px] px-4 font-semibold text-ink" onClick={() => setSheetOpen(false)}>Close</button>
            </div>
            {sheet}
          </div>
        </div>
      )}
    </div>
  );
}
