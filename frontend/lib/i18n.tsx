"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import hi from "@/locales/hi.json";
import en from "@/locales/en.json";
import hinglish from "@/locales/hinglish.json";
import bn from "@/locales/bn.json";
import mr from "@/locales/mr.json";
import te from "@/locales/te.json";
import ta from "@/locales/ta.json";
import gu from "@/locales/gu.json";
import kn from "@/locales/kn.json";
import ml from "@/locales/ml.json";

export type Lang = "hi" | "hinglish" | "en" | "bn" | "mr" | "te" | "ta" | "gu" | "kn" | "ml";

/** Every language the app offers: native name for the picker, BCP-47 tag for speech output. */
export const LANGS: { code: Lang; label: string; english: string; speech: string }[] = [
  { code: "hi", label: "हिन्दी", english: "Hindi", speech: "hi-IN" },
  { code: "hinglish", label: "Hinglish", english: "Hindi in English letters", speech: "hi-IN" },
  { code: "en", label: "English", english: "English", speech: "en-IN" },
  { code: "bn", label: "বাংলা", english: "Bengali", speech: "bn-IN" },
  { code: "mr", label: "मराठी", english: "Marathi", speech: "mr-IN" },
  { code: "te", label: "తెలుగు", english: "Telugu", speech: "te-IN" },
  { code: "ta", label: "தமிழ்", english: "Tamil", speech: "ta-IN" },
  { code: "gu", label: "ગુજરાતી", english: "Gujarati", speech: "gu-IN" },
  { code: "kn", label: "ಕನ್ನಡ", english: "Kannada", speech: "kn-IN" },
  { code: "ml", label: "മലയാളം", english: "Malayalam", speech: "ml-IN" },
];
const CODES = LANGS.map((l) => l.code) as string[];
export type Key = keyof typeof hi;
type Vars = Record<string, string | number>;

// Hindi and English are complete; any key missing from another language falls back to English.
const DICTS: Record<Lang, Partial<Record<Key, string>>> = { hi, hinglish, en, bn, mr, te, ta, gu, kn, ml };
const STORAGE_KEY = "hunarbol.lang.v1";
const DEFAULT_LANG: Lang = "hi";

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: Key, vars?: Vars) => string;
  /** Number formatting for amounts, e.g. 1,500 in English and Hindi locales. */
  money: (n: number) => string;
  /** Speech-output language tag for the current language, e.g. "ta-IN". */
  speechLang: string;
  /** "27 Nov 2026" style date from YYYY-MM-DD. */
  date: (iso: string) => string;
  /** "November 2026" style month from YYYY-MM. */
  month: (ym: string) => string;
};

const I18nContext = createContext<Ctx | null>(null);

// For code outside React (the API client): translate with the language currently on screen.
let activeT: (key: Key, vars?: Vars) => string = (k) => (en as Record<string, string>)[k] ?? k;
export function translate(key: string, vars?: Vars): string {
  return activeT(key as Key, vars);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && CODES.includes(saved)) setLangState(saved as Lang);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "hinglish" ? "hi-Latn" : lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem(STORAGE_KEY, l);
    // The account keeps the same choice (lib/auth.tsx saves it), so every phone and the server agree.
    window.dispatchEvent(new CustomEvent("hunarbol:lang", { detail: l }));
  }, []);

  // Applied by lib/auth.tsx when an account's saved language is restored on a new phone.
  useEffect(() => {
    const apply = (e: Event) => {
      const l = (e as CustomEvent<string>).detail;
      if (CODES.includes(l)) {
        setLangState(l as Lang);
        window.localStorage.setItem(STORAGE_KEY, l);
      }
    };
    window.addEventListener("hunarbol:apply-lang", apply);
    return () => window.removeEventListener("hunarbol:apply-lang", apply);
  }, []);

  const value = useMemo<Ctx>(() => {
    const dict = DICTS[lang];
    const t = (key: Key, vars?: Vars) => {
      let s = dict[key] ?? en[key];
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
      return s;
    };
    activeT = t;
    const money = (n: number) => `₹${n.toLocaleString(lang === "hi" ? "hi-IN" : "en-IN")}`;
    // The Hindi screens are written in Hinglish (Latin script), so dates use Latin month names too.
    const locale = "en-IN";
    const date = (iso: string) => {
      const d = new Date(`${iso}T00:00:00`);
      return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
    };
    const month = (ym: string) => {
      const d = new Date(`${ym}-01T00:00:00`);
      return Number.isNaN(d.getTime()) ? ym : d.toLocaleDateString(locale, { month: "long", year: "numeric" });
    };
    const speechLang = LANGS.find((l) => l.code === lang)?.speech ?? "hi-IN";
    return { lang, setLang, t, money, date, month, speechLang };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
