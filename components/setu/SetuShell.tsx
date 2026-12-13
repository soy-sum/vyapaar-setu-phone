"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, savePasscode } from "@/lib/finale/client";
import { PRIMARY } from "../Icons";
import { SetuLogo } from "./Logo";
import { BackGlyph } from "./parts";

/** DESIGN.md §5 Home: four items. Profile sits in the header. */
const NAV = [
  { href: "/setu", label: "Home" },
  { href: "/setu/history", label: "Deals" },
  { href: "/setu/buyers", label: "Buyers" },
  { href: "/setu/catalogue", label: "Products" },
];

export const CARD = "rounded-[16px] border border-line bg-surface p-5";
export const INPUT = "min-h-11 w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-base";
export const LABEL = "block text-[13px] font-medium text-muted";

type Setup = { database: boolean; callServer: boolean; signedIn?: boolean };

/** The frame of every Setu page: navigation, what is not set up, and the passcode prompt. */
export function SetuShell({ title, children, back, subtitle, hero, bottom }: {
  title: string;
  children: ReactNode;
  /** A back arrow before the title: a page to go to, or an action. A page with one has no bottom nav. */
  back?: { href: string } | { onClick: () => void };
  subtitle?: ReactNode;
  /** Replaces the title block (Home's dark header). */
  hero?: ReactNode;
  /** The page's one main action, pinned at the bottom (above the nav on a phone). */
  bottom?: ReactNode;
}) {
  const nav = !back;
  const path = usePathname();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [locked, setLocked] = useState(false);
  const [passcode, setPasscode] = useState("");

  useEffect(() => {
    void api<Setup>("/status").then((result) => {
      if (result.ok) setSetup(result.data);
      else if (result.error === "PASSCODE_REQUIRED") setLocked(true);
    });
  }, []);

  if (locked) {
    return (
      <main className="mx-auto max-w-md px-5 py-16">
        <form
          className={CARD}
          onSubmit={(event) => {
            event.preventDefault();
            savePasscode(passcode);
            window.location.reload();
          }}
        >
          <h1 className="mb-6"><SetuLogo size={44} /></h1>
          <label className={`${LABEL} mt-4`} htmlFor="passcode">Passcode</label>
          <input id="passcode" type="password" autoComplete="current-password" className={`${INPUT} mt-1`} value={passcode} onChange={(e) => setPasscode(e.target.value)} />
          <button type="submit" className={`${PRIMARY} mt-4 w-full`}>Open</button>
        </form>
        <Link href="/setu/sign-in" className={`${CARD} mt-4 block text-center font-semibold text-seller`}>Sign in with your phone</Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-5">
          <Link href="/setu" className="rounded-[10px] py-1"><SetuLogo size={26} /></Link>
          <span className="ml-auto flex items-center gap-4 sm:order-last">
            <Link href="/setu/profile" aria-current={path?.startsWith("/setu/profile") ? "page" : undefined} className={`flex min-h-11 items-center text-[15px] font-semibold ${path?.startsWith("/setu/profile") ? "text-primary" : "text-ink-2 hover:text-ink"}`}>Profile</Link>
            {setup?.signedIn && (
              <button type="button" className="min-h-11 text-sm text-muted underline" onClick={async () => { await fetch("/api/setu/auth/logout", { method: "POST" }); window.location.href = "/setu/sign-in"; }}>Sign out</button>
            )}
            <Link href="/" className="text-sm text-muted underline">Browser demo</Link>
          </span>
          <nav aria-label="Main" className="hidden gap-1 sm:flex">
            {NAV.map((item) => {
              const current = item.href === "/setu" ? path === "/setu" : path?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={`flex min-h-11 shrink-0 items-center rounded-[10px] px-3 text-[15px] font-semibold ${current ? "bg-primary-tint text-primary" : "text-ink-2 hover:text-ink"}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className={`mx-auto max-w-5xl px-4 py-6 sm:px-5 ${bottom ? (nav ? "pb-44 sm:pb-28" : "pb-28") : nav ? "pb-24 sm:pb-6" : ""}`}>
        {hero ?? <div className="flex items-start gap-2">
          {back && ("href" in back
            ? <Link href={back.href} aria-label="Back" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-[10px] text-ink"><BackGlyph /></Link>
            : <button type="button" aria-label="Back" onClick={back.onClick} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-[10px] text-ink"><BackGlyph /></button>)}
          <div className="min-w-0">
            <h1 className={`font-bold leading-tight ${back ? "pt-1.5 text-[22px] sm:text-[26px]" : "text-[26px] sm:text-[30px]"}`}>{title}</h1>
            {subtitle && <p className="text-[13px] text-ink-2">{subtitle}</p>}
          </div>
        </div>}
        {setup && !setup.database && (
          <p role="status" className="mt-4 rounded-xl border border-attention-edge bg-attention px-4 py-3 text-attention-ink">
            Database not set: add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to the server&apos;s environment. The browser demo works without it.
          </p>
        )}
        {setup?.database && !setup.callServer && (
          <p role="status" className="mt-4 rounded-xl border border-attention-edge bg-attention px-4 py-3 text-attention-ink">
            Call server not set: add CALL_SERVER_URL and WEBHOOK_SECRET to start phone calls.
          </p>
        )}
        <div className={hero ? "mt-4" : "mt-6"}>{children}</div>
      </main>
      {(bottom || nav) && (
        <div className={`fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface ${bottom ? "" : "sm:hidden"}`}>
          <div className="mx-auto max-w-xl px-4 pt-3 pb-2">
            {bottom}
            {nav && (
              <nav aria-label="Main" className={`grid grid-cols-4 sm:hidden ${bottom ? "mt-2" : ""}`}>
                {NAV.map((item) => {
                  const current = item.href === "/setu" ? path === "/setu" : path?.startsWith(item.href);
                  return (
                    <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined}
                      className={`flex min-h-11 items-center justify-center text-[13px] ${current ? "font-bold text-primary" : "text-ink-2"}`}>
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ErrorLine({ text }: { text: string | null }) {
  if (!text) return null;
  return <p role="alert" className="mt-3 rounded-[10px] border border-bad-edge bg-bad px-3 py-2 text-sm text-bad-ink">{text}</p>;
}
