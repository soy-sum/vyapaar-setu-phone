"use client";

// Sign in (SPEC-phone-calls 14.8; DESIGN.md §5 Welcome): language chips first, the logo, the
// bridge (the same figure in both languages), a headline in the chosen language, then phone and
// code. The words follow the chosen language; Punjabi, Marathi and Kannada need native-speaker
// review like the rest of the app.

import Link from "next/link";
import { useState } from "react";
import { api, problem } from "@/lib/finale/client";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";
import { ErrorLine } from "./SetuShell";
import { SetuLogo } from "./Logo";

type Words = { phone: string; send: string; code: string; sentTo: string; signIn: string; again: string; headline: string; sub: string; privacy: string };

const WORDS: Record<LanguageCode, Words> = {
  "en-IN": { phone: "Your mobile number", send: "Send code", code: "Code from the message", sentTo: "Code sent to", signIn: "Sign in", again: "Change number",
    headline: "Speak in English. Your buyer hears it in their own language.", sub: "Every figure checked, every deal on WhatsApp.", privacy: "Your prices and buyers are visible only to you." },
  "hi-IN": { phone: "आपका मोबाइल नंबर", send: "कोड भेजें", code: "मैसेज वाला कोड", sentTo: "कोड भेजा गया", signIn: "साइन इन करें", again: "नंबर बदलें",
    headline: "आप हिंदी में बोलिए। ख़रीदार अपनी भाषा में सुनेगा।", sub: "हर रकम जाँची हुई, हर सौदा WhatsApp पर।", privacy: "आपके दाम और ख़रीदार सिर्फ़ आपको दिखते हैं।" },
  "bn-IN": { phone: "আপনার মোবাইল নম্বর", send: "কোড পাঠান", code: "মেসেজের কোড", sentTo: "কোড পাঠানো হয়েছে", signIn: "সাইন ইন করুন", again: "নম্বর বদলান",
    headline: "আপনি বাংলায় বলুন। ক্রেতা নিজের ভাষায় শুনবেন।", sub: "প্রতিটি অঙ্ক যাচাই করা, প্রতিটি ডিল WhatsApp-এ।", privacy: "আপনার দাম আর ক্রেতাদের শুধু আপনিই দেখতে পান।" },
  "pa-IN": { phone: "ਤੁਹਾਡਾ ਮੋਬਾਈਲ ਨੰਬਰ", send: "ਕੋਡ ਭੇਜੋ", code: "ਮੈਸੇਜ ਵਾਲਾ ਕੋਡ", sentTo: "ਕੋਡ ਭੇਜਿਆ ਗਿਆ", signIn: "ਸਾਈਨ ਇਨ ਕਰੋ", again: "ਨੰਬਰ ਬਦਲੋ",
    headline: "ਤੁਸੀਂ ਪੰਜਾਬੀ ਵਿੱਚ ਬੋਲੋ। ਖਰੀਦਦਾਰ ਆਪਣੀ ਭਾਸ਼ਾ ਵਿੱਚ ਸੁਣੇਗਾ।", sub: "ਹਰ ਰਕਮ ਜਾਂਚੀ ਹੋਈ, ਹਰ ਸੌਦਾ WhatsApp 'ਤੇ।", privacy: "ਤੁਹਾਡੇ ਭਾਅ ਅਤੇ ਖਰੀਦਦਾਰ ਸਿਰਫ਼ ਤੁਹਾਨੂੰ ਦਿਸਦੇ ਹਨ।" },
  "mr-IN": { phone: "तुमचा मोबाइल नंबर", send: "कोड पाठवा", code: "मेसेजमधील कोड", sentTo: "कोड पाठवला", signIn: "साइन इन करा", again: "नंबर बदला",
    headline: "तुम्ही मराठीत बोला. खरेदीदार त्याच्या भाषेत ऐकेल.", sub: "प्रत्येक रक्कम तपासलेली, प्रत्येक सौदा WhatsApp वर.", privacy: "तुमचे दर आणि खरेदीदार फक्त तुम्हालाच दिसतात." },
  "kn-IN": { phone: "ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ", send: "ಕೋಡ್ ಕಳುಹಿಸಿ", code: "ಸಂದೇಶದ ಕೋಡ್", sentTo: "ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ", signIn: "ಸೈನ್ ಇನ್ ಮಾಡಿ", again: "ಸಂಖ್ಯೆ ಬದಲಿಸಿ",
    headline: "ನೀವು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ. ಖರೀದಿದಾರರು ತಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಕೇಳುತ್ತಾರೆ.", sub: "ಪ್ರತಿ ಮೊತ್ತ ಪರಿಶೀಲಿತ, ಪ್ರತಿ ವ್ಯವಹಾರ WhatsApp ನಲ್ಲಿ.", privacy: "ನಿಮ್ಮ ದರಗಳು ಮತ್ತು ಖರೀದಿದಾರರು ನಿಮಗೆ ಮಾತ್ರ ಕಾಣುತ್ತಾರೆ." },
};

/** The bridge: the seller's Hindi figure, Setu's arch, the buyer's Bengali figure, the stamp. */
function Bridge() {
  return (
    <div role="img" aria-label="Soumya speaks Hindi, Abhinav hears the same figures in Bengali, and both are confirmed" className="relative h-[300px] overflow-hidden rounded-[20px] bg-ink">
      <svg aria-hidden viewBox="0 0 358 300" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d="M40 250 Q179 30 318 250" fill="none" stroke="#3B2B85" strokeWidth="4" />
        <path d="M112 106 L112 176" stroke="#B3A6FF" strokeWidth="2" strokeDasharray="6 6" />
        <path d="M242 150 L242 186" stroke="#B3A6FF" strokeWidth="2" strokeDasharray="6 6" />
      </svg>
      <div className="absolute left-4 top-[22px] w-[196px] rounded-[16px_16px_16px_4px] bg-white px-3.5 py-3 text-ink">
        <p className="text-[12px] text-ink-2">Soumya · Ludhiana</p>
        <p lang="hi" className="text-[20px] font-bold leading-snug tabular-nums">50 बॉक्स, ₹1,480</p>
      </div>
      <p className="absolute left-1/2 top-[128px] -translate-x-1/2 rounded-[14px] bg-primary px-3.5 py-1 text-[14px] font-semibold text-white">Setu</p>
      <div className="absolute right-4 top-[186px] w-[196px] rounded-[16px_16px_4px_16px] bg-primary-tint px-3.5 py-3 text-ink">
        <p className="text-[12px] text-[#3A4250]">Abhinav · Kolkata</p>
        <p lang="bn" className="text-[20px] font-semibold leading-snug tabular-nums">৫০ বাক্স, ₹১,৪৮০</p>
      </div>
      <p lang="hi" className="absolute bottom-[26px] left-[22px] -rotate-[8deg] rounded-[6px] border-[2.5px] border-call-accent px-2.5 py-0.5 text-[16px] font-bold text-call-accent">पक्का</p>
    </div>
  );
}

const BUTTON = "mt-3 flex min-h-[52px] w-full items-center justify-center rounded-[12px] bg-primary text-[17px] font-semibold text-white disabled:opacity-50";

export function SignInPage() {
  const [language, setLanguage] = useState<LanguageCode>("hi-IN");
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const w = WORDS[language];

  async function sendCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await api("/auth/otp", { method: "POST", body: { phone } });
    setBusy(false);
    if (result.ok) setSent(true);
    else setError(problem(result));
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await api("/auth/verify", { method: "POST", body: { phone, code, language } });
    setBusy(false);
    if (result.ok) window.location.href = "/setu";
    else setError(problem(result));
  }

  return (
    <main className="setu-app mx-auto flex min-h-screen max-w-md flex-col bg-bg px-4 pb-6 pt-5">
      <div role="group" aria-label="Choose your language" className="flex flex-wrap gap-2">
        {LANGUAGES.map((l) => (
          <button key={l.code} type="button" lang={l.code} aria-pressed={language === l.code} onClick={() => setLanguage(l.code)}
            className={`h-10 rounded-full px-3.5 text-[15px] ${language === l.code ? "border-2 border-primary bg-primary-tint font-semibold text-primary" : "border-[1.5px] border-[#C9CFD8] bg-surface font-medium text-ink"}`}>
            {l.native}
          </button>
        ))}
      </div>

      <div className="mt-6"><SetuLogo size={44} /></div>
      <div className="mt-5"><Bridge /></div>

      <div lang={language}>
        <h1 className="mt-6 text-[26px] font-bold leading-[1.3]">{w.headline}</h1>
        <p className="mt-2 text-[16px] leading-normal text-[#3A4250]">{w.sub}</p>
      </div>

      <div className="flex-1" />
      {!sent ? (
        <form className="mt-6" onSubmit={sendCode} lang={language}>
          <label className="mb-1.5 block text-[14px] font-semibold" htmlFor="phone">{w.phone}</label>
          <div className="flex h-[52px] overflow-hidden rounded-[12px] border-[1.5px] border-[#C9CFD8] bg-surface focus-within:border-primary">
            <span className="flex items-center border-r border-border px-3 text-[17px] text-ink-2">+91</span>
            <input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" className="min-w-0 flex-1 px-3 text-[17px] font-medium outline-none" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <button type="submit" disabled={busy || phone.replace(/\D/g, "").length < 10} className={BUTTON}>{busy ? "…" : w.send}</button>
          <ErrorLine text={error} />
        </form>
      ) : (
        <form className="mt-6" onSubmit={verify} lang={language}>
          <p className="text-[14px] text-ink-2">{w.sentTo} +91 {phone}</p>
          <label className="mb-1.5 mt-3 block text-[14px] font-semibold" htmlFor="code">{w.code}</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} className="h-[52px] w-full rounded-[12px] border-[1.5px] border-[#C9CFD8] bg-surface text-center text-2xl tracking-[0.4em] outline-none focus:border-primary" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" disabled={busy || code.replace(/\D/g, "").length < 4} className={BUTTON}>{busy ? "…" : w.signIn}</button>
          <button type="button" className="mt-2 min-h-11 w-full text-sm text-ink-2 underline" onClick={() => { setSent(false); setCode(""); setError(null); }}>{w.again}</button>
          <ErrorLine text={error} />
        </form>
      )}
      <p lang={language} className="mt-2.5 text-center text-[12px] text-ink-2">{w.privacy}</p>
      <p className="mt-3 text-center text-[13px] text-ink-2"><Link href="/setu" className="underline">Use the passcode instead</Link></p>
    </main>
  );
}
