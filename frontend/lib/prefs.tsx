"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

// Display preferences. They are applied as data attributes on <html> so plain CSS can react.
export type Prefs = { largeText: boolean; highContrast: boolean; speakBack: boolean; onboarded: boolean };

const DEFAULTS: Prefs = { largeText: false, highContrast: false, speakBack: true, onboarded: false };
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
