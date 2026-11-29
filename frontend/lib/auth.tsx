"use client";

// Account state for the two personas. The session lives in an httpOnly cookie set by the API, so
// the token never touches JavaScript; this context only mirrors /api/auth/me.
// Guests can still use the wage ledger (saved under the phone's device id). Signing in moves that
// data into the account; signing out clears this phone's copy so the next person cannot see it.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { deviceId, sync } from "@/lib/sync";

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
  user: { id: string; phone: string; name: string; language: string; active_role: Role };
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
  state: "loading" | "signed-in" | "signed-out" | "offline";
  role: Role;
  login: (phone: string, pin: string) => Promise<Me>;
  register: (body: { phone: string; pin: string; name: string; role: Role; language: string }) => Promise<Me>;
  logout: () => Promise<void>;
  switchRole: (role: Role) => Promise<Me>;
  saveProfile: (role: Role, body: Partial<SeekerProfile & ProviderProfile>) => Promise<Me>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<Ctx["state"]>("loading");

  const refresh = useCallback(async () => {
    try {
      setMe(await api<Me>("/api/auth/me"));
      setState("signed-in");
    } catch (e) {
      setMe(null);
      setState(e instanceof ApiError && e.status === 401 ? "signed-out" : "offline");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signedIn = useCallback((m: Me) => {
    setMe(m);
    setState("signed-in");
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
      logout: async () => {
        await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
        for (const k of LEDGER_KEYS) window.localStorage.removeItem(k);
        setMe(null);
        setState("signed-out");
        window.dispatchEvent(new Event("hunarbol:auth"));
        window.dispatchEvent(new Event("hunarbol:avatars"));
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
