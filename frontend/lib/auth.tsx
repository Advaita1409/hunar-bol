"use client";

// Account state for the two personas. The session lives in an httpOnly cookie set by the API, so
// the token never touches JavaScript; this context only mirrors /api/auth/me.
// Guests can still use the wage ledger (saved under the phone's device id). Signing in moves that
// data into the account; signing out clears this phone's copy so the next person cannot see it.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { deviceId, sync } from "@/lib/sync";

/** API role ids (stable, stored in the database) and what the product calls them:
 *  "provider" = Job Seeker (the worker who does the job)
 *  "seeker"   = Job Provider / Hiring User (the person who needs the job done)
 *  The ids predate the naming decision; labels live in locales (roleProvider*, roleSeeker*). */
export type Role = "seeker" | "provider";
export type SeekerProfile = { name: string; city: string; area: string; address_note: string };
export type ProviderProfile = {
  name: string;
  trade: string;
  skills: string;
  areas: string;
  city: string;
  experience_years: number;
  daily_rate: number;
  languages: string;
  available: boolean;
  rating: number | null;
  rating_count: number;
  jobs_done: number;
};
export type Me = {
  user: { id: string; phone: string; name: string; language: string; active_role: Role; has_pin?: boolean };
  profiles: { seeker: SeekerProfile | null; provider: ProviderProfile | null };
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** JSON call to the API with the session cookie and the device id. Throws ApiError with the API's message. */
export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(path, {
    credentials: "same-origin",
    ...rest,
    body: json === undefined ? rest.body : JSON.stringify(json),
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId(), ...(rest.headers ?? {}) },
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = (data as { detail?: unknown }).detail;
    const msg = typeof d === "string" ? d : Array.isArray(d) ? String((d[0] as { msg?: string })?.msg ?? "invalid input").replace(/^Value error, /, "") : `error ${res.status}`;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

const LEDGER_KEYS = [
  "hunarbol.entries.v1",
  "hunarbol.payments.v1",
  "hunarbol.profile.v1",
  "hunarbol.complaints.v1",
  "hunarbol.avatars.v1",
  "hunarbol.avatar.active.v1",
  "hunarbol.outbox.v1",
];

type Ctx = {
  me: Me | null;
  ready: boolean;
  /** "signed-out" when the API answered 401, "offline" when it could not be reached. */
  state: "loading" | "signed-in" | "signed-out" | "offline" | "offline-known";
  role: Role;
  login: (phone: string, pin: string) => Promise<Me>;
  register: (body: { phone: string; pin: string; name: string; role: Role; language: string }) => Promise<Me>;
  logout: () => Promise<void>;
  /** Adopt a session the API just started (OTP verify / complete). */
  acceptSession: (m: Me) => Me;
  switchRole: (role: Role) => Promise<Me>;
  saveProfile: (role: Role, body: Partial<SeekerProfile & ProviderProfile>) => Promise<Me>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);
// Set while this phone has a signed-in session, so the offline-first ledger still opens without network.
const KNOWN_KEY = "hunarbol.session.v1";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<Ctx["state"]>("loading");

  const refresh = useCallback(async () => {
    try {
      setMe(await api<Me>("/api/auth/me"));
      setState("signed-in");
      window.localStorage.setItem(KNOWN_KEY, "1");
    } catch (e) {
      setMe(null);
      if (e instanceof ApiError && e.status === 401) {
        window.localStorage.removeItem(KNOWN_KEY);
        setState("signed-out");
      } else setState(window.localStorage.getItem(KNOWN_KEY) ? "offline-known" : "offline");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signedIn = useCallback((m: Me) => {
    setMe(m);
    setState("signed-in");
    window.localStorage.setItem(KNOWN_KEY, "1");
    window.dispatchEvent(new Event("hunarbol:auth"));
    void sync(); // pull the account's ledger (including anything this phone had as a guest)
    return m;
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      me,
      ready: state !== "loading",
      state,
      role: me?.user.active_role ?? "provider",
      refresh,
      login: async (phone, pin) => signedIn(await api<Me>("/api/auth/login", { method: "POST", json: { phone, pin } })),
      register: async (body) => signedIn(await api<Me>("/api/auth/register", { method: "POST", json: body })),
      acceptSession: signedIn,
      logout: async () => {
        await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
        for (const k of [...LEDGER_KEYS, KNOWN_KEY]) window.localStorage.removeItem(k);
        // A full reload to a plain login: nothing of the last person stays in memory, and the
        // next person doesn't land on the page the last one was on.
        window.location.replace("/login");
      },
      switchRole: async (role) => {
        const m = await api<Me>("/api/auth/switch", { method: "POST", json: { role } });
        setMe(m);
        return m;
      },
      saveProfile: async (role, body) => {
        const m = await api<Me>(`/api/auth/profiles/${role}`, { method: "PUT", json: body });
        setMe(m);
        return m;
      },
    }),
    [me, state, refresh, signedIn],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Ctx {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
}

export const TRADES = ["electrician", "plumber", "carpenter", "painter", "mason", "mechanic", "technician", "cleaner", "driver"] as const;
