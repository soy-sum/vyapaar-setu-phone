# Vyapaar Setu: end-to-end test script

One pass takes about 40 minutes with two people: the **seller** (Hindi, uses the app) and the
**buyer** (Bengali, uses only a phone with WhatsApp). Tick each step; write what you saw when it
differs. Stop at the first ✗ in sections 0–3: everything after depends on them.

Demo data after **Reset demo**: seller Soumya, Rathore Electrodes, Ludhiana (Punjab); buyer
**Ram**, Kolkata (West Bengal), Bengali. Products and floors:

| Product | List | Floor (seller only) |
|---|---|---|
| E6013 2.5 mm | ₹1,500 / box | ₹1,420 |
| E6013 3.15 mm | ₹1,450 / box | ₹1,400 |
| E7018 3.15 mm | ₹2,400 / box | ₹2,280 |

---

## 0. Before you start (10 min)

| # | Do | Expect | ✓ |
|---|---|---|---|
| 0.1 | Both phones are on Exotel's verified numbers (trial account) | Listed | |
| 0.2 | Both phones send the Twilio sandbox "join <code>" message (valid 72 h) and any message within 24 h of the test | Twilio replies "joined" | |
| 0.3 | Render: `npm run preflight -- --url https://<call server>` · Laptop: `npm run demo:up`, paste the two printed addresses into Exotel and Twilio, then `npm run preflight` | Every line green; no key is printed | |
| 0.4 | Open the app (`/setu`), sign in (phone code or passcode) | Home opens | |
| 0.5 | Profile → **Reset demo** | "Reset" message; Home shows Ram; Products shows the three rows above | |
| 0.6 | Profile: your phone is the seller's phone, language Hindi · Buyers → Ram: phone is the buyer's phone | Correct numbers | |

## 1. Without keys (submission rules, 5 min)

| # | Do | Expect | ✓ |
|---|---|---|---|
| 1.1 | Move `.env` aside; `docker compose up --build`; open http://localhost:3000 | Main split screen, not a default page; no crash | |
| 1.2 | `GET /api/health` | `"sarvam": false, "llm": false`; no key values | |
| 1.3 | **Try the sample deal**; press the highlighted talk key (Space seller / Enter buyer) to the end | Amber price with no unit is asked; private floor warning on the seller side only; a "didn't catch that" turn; read-back in both languages; quotation total **₹8,56,680** | |
| 1.4 | **Start live call** with no keys | Clear "API key not set" message, nothing breaks | |
| 1.5 | Put `.env` back | — | |

## 2. A phone deal call, happy path (10 min)

Seller: Buyers → **Ram** → read **Before you call** and the private floor strip → **Call Ram · new deal**.

| # | Who / says | Expect | ✓ |
|---|---|---|---|
| 2.1 | — | Connecting screen: mark draws once; "Calling you…" | |
| 2.2 | Seller answers | Hears Setu in Hindi; screen: "Calling Ram…" | |
| 2.3 | Buyer answers | Hears who Setu is, in Bengali, and is asked about language and consent. Seller hears "Ram has answered…" | |
| 2.4 | Buyer: **"হ্যাঁ"** (or presses 1) to language and to consent | Both told the other is on the line; dark live-call screen opens; timer runs | |
| 2.5 | Seller: **"नमस्ते राम जी, E6013 तीन पॉइंट एक पाँच, पचास बॉक्स चाहिए?"** | Buyer hears it in Bengali. Tile shows **50 boxes**, check seal; Product and Qty planks laid | |
| 2.6 | Buyer: **"হ্যাঁ, পঞ্চাশ বক্স। দাম কত?"** | Seller hears Hindi | |
| 2.7 | Seller: **"चौदह सौ अस्सी रुपये प्रति बॉक्स"** (₹1,480 / box) | Buyer hears ₹1,480 per box in Bengali. Tile: **₹1,480**, "Rate per box"; private chip "₹80 above your floor" on the seller's screen only | |
| 2.8 | Buyer: **"চোদ্দশো ষাট টাকা করুন"** (₹1,460) | Seller hears it; tile shows ~~₹1,480~~ ₹1,460 "lowered by Ram"; floor chip updates | |
| 2.9 | Seller: **"ठीक है, चौदह सौ साठ। पेमेंट तीस दिन, भाड़ा आपका, सात दिन में डिलीवरी"** | Freight, Delivery, Payment planks laid; **6 of 6 planks**; total shown with IGST | |
| 2.10 | Seller: **"डील फ़ाइनल"** | Setu reads the final terms to both, each in their language. Phone: read-back screen (card, You / Ram slots, What happens next, **Confirm** button) | |
| 2.11 | Buyer: **"হ্যাঁ, ঠিক আছে"** | Ram slot: **Said yes** with his words | |
| 2.12 | Seller taps **Confirm: counts as your yes** (or says "हाँ") | Your slot: Confirmed. **पक्का · CONFIRMED** stamp lands once on the total; phone buzzes; both hear goodbye; call ends | |
| 2.13 | Laptop at ≥1024 px during 2.5–2.12 | Bridge: Hindi panel · figure on the arch · Bengali panel; planks and total below; floor only in the seller panel; the arch turns solid with the stamp | |

**Measure:** for 2.5–2.9, time from the speaker stopping to the listener hearing the first word
(stopwatch, or `turn timing` lines in the call-server log). Target: ≤ 3 s; benchmark median 2.1 s.

## 3. WhatsApp and the deal trail (5 min)

| # | Do | Expect | ✓ |
|---|---|---|---|
| 3.1 | Wait ≤ 1 min after the call | Buyer gets the summary in **Bengali**, ending "reply 1 to confirm, 2 to change"; seller gets a **Hindi** copy | |
| 3.2 | Read the buyer's message carefully | **No floor price, no "above your floor", no private note** anywhere | |
| 3.3 | Open the deal (Home → To ping, or the call page → Deal) | Trail: Agreed on call ● → Summary sent ● → "Ram confirmed the order" ○ (next). The summary he received is shown, with a Hindi copy link | |
| 3.4 | Buyer replies **1** (or "হ্যাঁ") | Within seconds: status **Order confirmed**; trail step "Replied on WhatsApp · time · written proof saved"; seller gets a "confirmed" message | |

## 4. The bill (5 min)

| # | Do | Expect | ✓ |
|---|---|---|---|
| 4.1 | Deal page → **Review bill** | Paper preview: **Rathore Electrodes** as the header, GSTIN, PROFORMA INVOICE + number + date, Bill to Ram · Kolkata, West Bengal, item with HSN, Taxable value, **IGST 18%** (Punjab → West Bengal), Total, Payment due (bill date + 30 days), "Sent via Vyapaar Setu" footer | |
| 4.2 | Check the sums | 50 × ₹1,460 = ₹73,000; IGST ₹13,140; total **₹86,140** | |
| 4.3 | Switch to **Estimate** and back | GSTIN/HSN hidden on Estimate; figures unchanged ("Figures locked from the call") | |
| 4.4 | **Preview the PDF** | PDF opens; business name at the top, the mark + "Sent via Vyapaar Setu" at the bottom | |
| 4.5 | **Send bill to Ram on WhatsApp** | Buyer gets the PDF in Bengali, seller a Hindi copy; status **Bill sent**; trail shows Bill sent and Payment due date | |
| 4.6 | Open the buyer's PDF | No floor price; Bengali text renders (no boxes or broken letters) | |
| 4.7 | Deal page → **Remind on WhatsApp** | Buyer gets a polite reminder in Bengali | |
| 4.8 | **Mark paid** → confirm | Status Paid; Home "To collect" no longer lists it | |

## 5. Trust-layer cases (one more call, 8 min)

Start another call to Ram (**new deal**). Each row is one turn.

| # | Who / says | Expect | ✓ |
|---|---|---|---|
| 5.1 | Seller: **"E7018, बीस बॉक्स, दो हज़ार चार सौ"** (no "per box") | Seller is asked "per box or per kg?"; **buyer hears nothing** until she answers | |
| 5.2 | Seller: **"प्रति बॉक्स"** | Now the buyer hears ₹2,400 per box | |
| 5.3 | Buyer: **"দুই হাজার দুশো টাকা"** (₹2,200, below the ₹2,280 floor) | Offer is passed to the seller; then Setu privately tells **only the seller** it is below her floor. Buyer hears no floor | |
| 5.4 | Buyer: cough / mumble ~1 s | "Please say that again" to the buyer only; nothing relayed | |
| 5.5 | Seller: a product Setu doesn't know, e.g. **"E6010 बीस बॉक्स"** | Call goes on; the seller's card asks "Which product is …?" with a picker; read-back waits until she picks | |
| 5.6 | Seller: **"डील फ़ाइनल"**, buyer: **"না"** | Back to bargaining: "what should change?"; card status Drafting; Ram slot "Wants a change" | |
| 5.7 | Seller ends the call from the app (or hangs up) | Other side is told; call ends; deal stays **Being agreed**; Home → To ping lists it | |
| 5.8 | Toggle **Behind the call** on a finished call | Each turn's trace; seller only | |

## 6. Failure paths (5 min)

| # | Do | Expect | ✓ |
|---|---|---|---|
| 6.1 | Start a call; buyer **rejects** | Seller hears the buyer is busy / didn't answer; call ends with that reason | |
| 6.2 | Start a call; buyer answers and says **"না"** to consent | Polite goodbye to buyer; seller told he declined; nothing relayed | |
| 6.3 | Mid-call, buyer hangs up | Seller is told; transcript so far is kept | |
| 6.4 | On the deal from 5.7, buyer replies **2** to a summary (if one was sent) | Status **Change asked**; Home → To ping "wants to change something" | |

## 7. Call from the app (one phone, 5 min)

| # | Do | Expect | ✓ |
|---|---|---|---|
| 7.1 | Buyer page → "call from this browser" (Chrome, localhost or https, headphones) | Mic permission asked; Connecting shows only "Calling Ram…" and **Cancel call** | |
| 7.2 | Run steps 2.4–2.12 speaking into the laptop | Same behaviour; Mute and End work; on-screen Yes/No act as keys 1/2 | |

## 8. Screens (5 min)

| # | Do | Expect | ✓ |
|---|---|---|---|
| 8.1 | Phone width (390 px): Home, Buyer, Deal, Review bill, live call | Nothing cut off; one primary button pinned at the bottom; tap targets ≥ 44 px | |
| 8.2 | Laptop 1280×800: same pages and the Bridge | Layout per `design/`; the floor never appears under the arch | |
| 8.3 | OS "reduce motion" on | Stamp, digit roll and plank fill appear without animation | |

---

## Results

| Measure | Result |
|---|---|
| Steps passed / total | |
| Turn time, median and slowest (2.5–2.9) | |
| Figures heard correctly by the listener / figures said | |
| Times Setu asked again (expected / unexpected) | |
| Any floor or private note seen by the buyer (must be 0) | |
| WhatsApp summary arrival time after hang-up | |
| Bugs (step, what happened, screenshot) | |

Reset between runs: Profile → **Reset demo** (clears every deal except Ram's two past ones).
