"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

// Display preferences. They are applied as data attributes on <html> so plain CSS can react.
export type Prefs = {
  largeText: boolean;
  highContrast: boolean;
  speakBack: boolean;
  onboarded: boolean;
  /** Which voice reads replies aloud. */
  voiceGender: "female" | "male";
  /** Keep listening after each reply, so the assistant can be used without touching the phone. */
  handsFree: boolean;
  /** Speech engine. "browser" needs no key; "sarvam" is used only if chosen and the server has a key. */
  voiceProvider: "browser" | "sarvam";
};

const DEFAULTS: Prefs = {
  largeText: false,
  highContrast: false,
  speakBack: true,
  onboarded: false,
  voiceGender: "female",
  handsFree: false,
  voiceProvider: "browser",
};

/** Read prefs outside React (speech helpers run in callbacks). */
export function readPrefs(): Prefs {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    return { ...DEFAULTS, ...(JSON.parse(window.localStorage.getItem("hunarbol.prefs.v1") ?? "{}") as Partial<Prefs>) };
  } catch {
    return DEFAULTS;
  }
}
const KEY = "hunarbol.prefs.v1";

type Ctx = { prefs: Prefs; setPref: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void; ready: boolean };
const PrefsContext = createContext<Ctx | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setPrefs({ ...DEFAULTS, ...(JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) });
    } catch {
      /* keep defaults */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    const el = document.documentElement;
    el.dataset.text = prefs.largeText ? "large" : "normal";
    el.dataset.contrast = prefs.highContrast ? "high" : "normal";
  }, [prefs.largeText, prefs.highContrast]);

  const setPref = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => {
    setPrefs((p) => {
      const next = { ...p, [k]: v };
      window.localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo(() => ({ prefs, setPref, ready }), [prefs, setPref, ready]);
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Ctx {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside PrefsProvider");
  return ctx;
}

export function clearPrefs() {
  window.localStorage.removeItem(KEY);
}
