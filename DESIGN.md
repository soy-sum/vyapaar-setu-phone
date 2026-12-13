# Vyapaar Setu: Design guideline (finale build)

> **For Claude Code.** Implement this across the seller app (`/setu/*`) and the live call screens.
> The target screens are the HTML mockups in `design/` (unzip `setu-ui-mockups.zip`):
> `Welcome`, `Home`, `Buyer`, `Main` (phone call, quantity), `CallRate` (phone call, rate),
> `QuoteSheet`, `ReadBack`, `Deal`, `Bill`, `Bridge` (laptop/projector call).
> Match them closely. **Change only layout, styling, copy and motion.** Call, deal, WhatsApp and
> trust-layer logic stay untouched. All tests keep passing.

---

## 1. The idea everything follows

**Setu means bridge. Every deal is a bridge being built.**

- Each agreed term (product, quantity, rate, freight, delivery, payment) is a **plank**.
  Laid = filled. Being confirmed = dashed. Not discussed yet = empty.
- The **latest checked figure sits on the arch**, between the two languages.
- When every plank is laid and both say yes, the stamp lands: **पक्का · CONFIRMED**.
- Product hierarchy: **the call is the star**, WhatsApp is the record, the app is the back office.
  The app never competes with the call for attention.

If a screen has no bridge, plank or stamp anywhere, ask whether it should.

---

## 2. Logo

Put the logo files in `public/brand/`:
- `setu-logo.svg` (full colour, for light backgrounds)
- `setu-logo-light.svg` (for dark backgrounds; make it if only one version is given: same mark,
  light ink)
- `setu-mark.svg` (the symbol alone, for small sizes and the favicon)
- generate `favicon.ico`, `apple-touch-icon.png` (180 px) and `icon-512.png` from the mark.

**Where it goes:**
| Place | Version | Size |
|---|---|---|
| Welcome / sign-in, above the headline | full logo | 40–48 px tall |
| Seller app header (Home, Buyers, Products, Deals) | mark + "Vyapaar Setu" wordmark, or full logo | 24–28 px tall |
| Browser / projector call top bar (`Bridge`) | light version | 28 px tall |
| Phone live call | mark only, top-left, small | 20 px |
| Connecting screen (while phones ring) | mark, centred, with the arch drawing itself once | 64 px |
| Empty states | mark, muted (40% opacity) | 48 px |
| Bill / proforma PDF | **seller's business name is the header**; Setu only in the footer: "Sent via Vyapaar Setu" + mark | 12 px |
| Browser tab / home-screen icon | mark | favicon sizes |
| WhatsApp messages | no image; last line of text "— via Vyapaar Setu" | — |

**Rules:**
- Clear space around the logo = at least the height of the mark's arch.
- Never stretch, recolour, rotate, add shadows, or place it on a busy background.
- Minimum size: 20 px tall for the mark, 24 px for the full logo.
- If the logo has its own brand colour, use it for the logo only. Change `--primary` to it
  only if white text on it passes 4.5:1 contrast; otherwise keep indigo `#2F3E9E` as primary.

---

## 3. Tokens

Put these in Tailwind theme / CSS variables and use only these.

**Colour (light app):**
| Token | Hex | Use |
|---|---|---|
| `--bg` | `#EEF1F4` | page background (carbon-paper grey) |
| `--surface` | `#FFFFFF` | cards, sheets |
| `--border` | `#DCE1E7` | card borders |
| `--divider` | `#E8ECF0` | rows inside cards |
| `--ink` | `#14161A` | main text |
| `--ink-2` | `#5A6370` | secondary text (passes 4.5:1 on white) |
| `--primary` | `#2F3E9E` | stamp-ink indigo: confirmed, primary buttons, laid planks |
| `--primary-tint` | `#E8EBFA` | indigo backgrounds, selected chips |
| `--private-bg` / `--private-ink` / `--private-border` | `#FFF4DC` / `#8A5A00` / `#F0D79B` | anything only the seller sees |
| `--danger` | `#B42318` | overdue, End call outline |
| `--paid` | `#1F6B45` on `#E3F4EA` | paid status |

**Colour (call screens, dark):**
| Token | Hex |
|---|---|
| `--call-bg` | `#0F1115` |
| `--call-surface` | `#1A1D23` |
| `--call-line` | `#2A2F3A` |
| `--call-ink-2` | `#A9B1BC` |
| `--call-accent` | `#9AA8FF` (checks, waveform on dark) |
| `--call-plank` | `#1E2550` laid plank, `#2F3E9E` just-laid plank |
| `--call-private` | `#33270A` bg, `#FFD27A` / `#FFE3A6` text |
| `--end` | `#E5484D` |

**Type:**
- **Hind** (400/500/600/700) for Latin and Devanagari; **Hind Siliguri** for Bengali;
  Noto Sans Gurmukhi / Kannada for Punjabi / Kannada. Load via `@fontsource` or Google Fonts.
- Replace Inter / Space Grotesk in the seller app and call screens with Hind.
- Scale: 12 · 13 · 14 · 15 · 17 · 22 · 26 · 30 · 34; call hero figures 88–132 (phone), 112 (laptop).
- `font-variant-numeric: tabular-nums` on **every** amount and quantity.
- Indian digit grouping everywhere: ₹1,70,700. Unit always next to a figure: ₹1,480 / box.

**Shape and space:** spacing in steps of 4/8; cards radius 14–16; buttons radius 10–14;
chips radius 10–12; touch targets ≥ 44 px; phone-first at 390 px.

---

## 4. Components

- **Check seal:** a filled indigo circle with a white tick (18–20 px) next to any figure the engine
  confirmed. On dark screens, light indigo with a dark tick.
- **Confirming:** dashed indigo outline around the value + "confirming…" in indigo.
- **Changed value:** the old value struck through, then the new one, then who changed it
  ("~~₹1,500~~ ₹1,480 · lowered by Abhinav").
- **Private strip:** lock icon + "Only you see this" + the content, in the private colours.
  Used for floor price, last rate to this buyer, bargaining habits, below-floor warnings.
  It never appears on anything the buyer sees.
- **Plank strip ("The deal so far · 4 of 6 planks laid"):** six equal tiles in a row:
  Product, Quantity, Rate, Freight, Delivery, Payment. Laid = filled with a top accent bar;
  just laid = brighter; confirming = dashed; empty = dashed grey with "Not discussed yet".
- **Mini plank bar:** six small segments (e.g. 4 filled of 6) used on Home rows, the buyer's
  deal list and the deal page header instead of a plain status chip (keep the status word next to it).
- **Stamp:** a rounded rectangle, 3 px indigo border, rotated −8°: "पक्का" large over
  "CONFIRMED" small with letter spacing. Appears only when both sides have confirmed.
- **Buttons:** one primary per screen (indigo, full width, pinned to the bottom bar);
  secondary = outlined; destructive = red outline (End call) or red fill on call screens.
- **Status words:** Drafting · Agreed on call · Summary sent, waiting · Changes asked ·
  Order confirmed · Bill sent · Paid.

---

## 5. Screens

### Welcome / sign-in (`Welcome`)
Language chips first (each in its own script), then the logo, then an illustration of the bridge:
Soumya's Hindi bubble, the Setu arch, Abhinav's Bengali bubble, the same figure in both,
a small पक्का stamp. Headline in the chosen language. Phone + OTP below, one primary button.
Line under it: "Your prices and buyers are visible only to you."

### Home (`Home`)
Dark header with the logo/mark, "नमस्ते, <name>", and **₹ to collect this week · ₹ overdue**.
Then **To collect** (most overdue first; Remind on WhatsApp, Mark paid), then **To ping**
(Call / Message). Mini plank bars on open deals. A "Get ready for your first bill" card
until profile and products are complete. **Call a buyer** pinned at the bottom, above a
4-item nav (Home, Deals, Buyers, Products).

### Buyer page (`Buyer`)
Header with initials, city/state, confirmed language. Three numbers (business this year,
deals, average payment delay). **Before you call** dark card with insights computed only from
past deals (last deal + rate, settles ₹X below first quote, average delay, order rhythm,
freight habit), footer "From your N deals with <buyer>"; hide any line without enough data.
Private strip with the floor. Deal list with mini plank bars and status. Pinned
**Call <buyer> · new deal / continue**.

### Connecting (while phones ring)
Mark centred with the arch drawing once; "Calling you… / Calling Abhinav… / Abhinav is agreeing…"
as three steps; the **Before you call** brief below, so the ringing time is useful.

### Live call, phone (`Main`, `CallRate`)
Full-screen dark call UI. Top: buyer, "hears <language>", Live dot, timer. A line saying who
spoke and that Setu is passing it on. **Half the screen is one tile with the latest figure**
(quantity, rate, payment, delivery): label, check seal, the figure huge, the unit, and what the
other side hears in their script. Changed values and the private floor chip show on the tile.
Below: the plank strip (4 compact tiles on phone), one private insight line, then call buttons:
Mute, Quotation (opens the full sheet), Repeat, End.

### Live call, laptop / projector (`Bridge`) — the hero screen
Three columns: seller panel (Hindi, what she heard, private note at the bottom) · the arch with
the latest figure sitting on it and the figure in both scripts under it · buyer panel (Bengali,
what he said, "never hears the seller's floor"). Full-width plank strip at the bottom with the
running total. Logo top-left, Live + timer centre, End call right. Use this layout for the
browser call at ≥ 1024 px. Add the **Behind the call** toggle here (see the earlier prompt).

### Full quotation sheet (`QuoteSheet`)
The full card: header + status, items with check seals and change history, terms rows,
totals (IGST or CGST + SGST), "Still to agree" with Skip, private strip, last two turns.

### Read-back (`ReadBack`)
"Setu read the final terms to both of you." The full card, status "Agreed on call", two
slots **You** and **<buyer>** filling with "Confirmed (tapped)" / "Said yes" + the words heard.
Seller's **Confirm** button visible only during read-back. The stamp lands on the totals.
"What happens next": summary on WhatsApp → buyer replies 1 (or voice note) → review bill.

### Deal page (`Deal`)
Amount large, status, one-line terms. **Deal trail** (a vertical line of steps): Agreed on call →
Summary sent → Buyer confirmed (reply or voice note, time, "written proof saved") → Send the bill
→ Payment due. The summary the buyer received, in his language. Bottom: Call again · **Review bill**.

### Review bill (`Bill`)
Proforma invoice / Estimate switch. A paper-like preview: seller name and GSTIN as the header,
bill to, item with HSN, taxable value, IGST or CGST + SGST, total, terms line, "Payment due <date>",
"Terms as agreed on the call of <date> and confirmed by the buyer on WhatsApp". Chips: buyer gets
<language>, you get <language>, figures locked from the call. Missing details as one action
row ("Add your GSTIN"). Pinned **Send bill to <buyer> on WhatsApp**. Footer of the PDF:
"Sent via Vyapaar Setu" + mark.

---

## 6. Motion (only these; respect `prefers-reduced-motion`)

1. **New figure on the tile / arch:** digits roll in (200–250 ms), the previous figure slides into
   its plank.
2. **Plank laid:** the tile fills from left to right (200 ms).
3. **Both yes:** the arch turns solid, the stamp scales from 1.2 to 1.0 with a slight settle
   (300 ms), once; `navigator.vibrate(30)` where supported.
4. **Connecting:** the logo's arch draws once.

No other entrance animations, no hover effects on every card.

---

## 7. Copy and accessibility

- Plain words. Never: leg, session, interpreter, turn, payload, webhook, status callback.
  Use: your call, Abhinav's call, Setu is translating, Abhinav said, you hear.
- Every wait says what Setu is doing. Every failure says what happened and offers a next step.
- Real `<button>` / `<a>` / `<label>`; `aria-label` on icon-only buttons; text contrast ≥ 4.5:1
  (also the 12 px grey labels).
- Never show the floor price or private notes on anything the buyer receives.

---

## 8. Order of work (stop and send 390 px + 1280×800 screenshots after each)

1. Tokens, fonts, logo files, header with logo, favicon.
2. Live call: phone (`Main`/`CallRate`) and laptop (`Bridge`), the plank strip, motion 1–2.
3. Read-back + stamp (motion 3), Deal page, Review bill (+ PDF footer).
4. Home, Buyer page, Connecting screen, Welcome / sign-in.
5. Quotation sheet, empty states, remaining screens restyled with the same tokens.
