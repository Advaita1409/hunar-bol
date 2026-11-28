// Keeps this device's data in step with the API.
//
// Every change is saved on the phone first (so the app works with no network) and queued in an
// outbox. The outbox is sent to the API in order; when the API is unreachable it simply waits and
// is retried on the next change, when the app starts, and when the phone comes back online.
// After the outbox is empty, the API's copy is pulled down and becomes the phone's copy.

import type { Complaint, Entry, Payment } from "@/lib/store";
import type { Profile } from "@/lib/profile";
import type { AvatarConfig } from "@/lib/avatar/types";

const DEVICE_KEY = "hunarbol.device.v1";
const OUTBOX_KEY = "hunarbol.outbox.v1";
export const ENTRIES_KEY = "hunarbol.entries.v1";
export const PAYMENTS_KEY = "hunarbol.payments.v1";
export const PROFILE_KEY = "hunarbol.profile.v1";
export const COMPLAINTS_KEY = "hunarbol.complaints.v1";
export const AVATARS_KEY = "hunarbol.avatars.v1";
export const AVATAR_ACTIVE_KEY = "hunarbol.avatar.active.v1";

export type Op =
  | { kind: "addEntry"; entry: Entry }
  | { kind: "updateEntry"; entry: Entry }
  | { kind: "deleteEntry"; id: string }
  | { kind: "payment"; payment: Payment }
  | { kind: "profile"; profile: Profile }
  | { kind: "complaint"; complaint: Complaint }
  | { kind: "avatarSave"; avatar: AvatarConfig; active: boolean }
  | { kind: "avatarActive"; id: string }
  | { kind: "avatarDelete"; id: string }
  | { kind: "clearAll" };

export type SyncState = "synced" | "pending" | "offline" | "syncing";

const listeners = new Set<() => void>();
let state: SyncState = "synced";
let running: Promise<void> | null = null;

/** Pages call this to re-read their data after the API's copy arrives. */
export function onDataChange(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function syncState(): SyncState {
  return state;
}

function emit(next?: SyncState) {
  if (next) state = next;
  for (const cb of listeners) cb();
}

export function deviceId(): string {
  let id = window.localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

function readOutbox(): Op[] {
  try {
    return JSON.parse(window.localStorage.getItem(OUTBOX_KEY) ?? "[]") as Op[];
  } catch {
    return [];
  }
}

function writeOutbox(ops: Op[]) {
  window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(ops));
}

export function pendingCount(): number {
  return typeof window === "undefined" ? 0 : readOutbox().length;
}

/** Queue a change for the API and try to send it straight away. */
export function enqueue(op: Op) {
  const ops = op.kind === "clearAll" ? [op] : [...readOutbox(), op];
  writeOutbox(ops);
  emit("pending");
  void sync();
}

async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId(), ...(init.headers ?? {}) },
  });
  // 404 on delete means it is already gone; 409 means a clash we cannot fix by retrying.
  if (!res.ok && res.status !== 404 && res.status !== 409) throw new Error(`API ${res.status}`);
  return res;
}

const toApiProfile = (p: Profile) => ({
  name: p.name,
  phone: p.phone,
  city: p.city,
  skills: p.skills,
  experience: p.experience,
  daily_rate: p.dailyRate,
  langs: p.langs,
});

async function send(op: Op) {
  switch (op.kind) {
    case "addEntry": {
      const e = op.entry;
      await api("/api/entries", {
        method: "POST",
        body: JSON.stringify({ id: e.id, date: e.date, employer: e.employer, site: e.site, hours: e.hours, amount: e.amount, transcript: e.transcript }),
      });
      return;
    }
    case "updateEntry": {
      const e = op.entry;
      await api(`/api/entries/${e.id}`, {
        method: "PATCH",
        body: JSON.stringify({ date: e.date, employer: e.employer, site: e.site, hours: e.hours, amount: e.amount }),
      });
      return;
    }
    case "deleteEntry":
      await api(`/api/entries/${op.id}`, { method: "DELETE" });
      return;
    case "payment": {
      const p = op.payment;
      await api("/api/payments", { method: "POST", body: JSON.stringify({ id: p.id, date: p.date, employer: p.employer, amount: p.amount }) });
      return;
    }
    case "profile":
      await api("/api/profile", { method: "PUT", body: JSON.stringify(toApiProfile(op.profile)) });
      return;
    case "complaint": {
      const c = op.complaint;
      await api("/api/complaints", {
        method: "POST",
        body: JSON.stringify({ id: c.id, employer: c.employer, amount_due: c.amount_due, days: c.days, channel: c.channel }),
      });
      return;
    }
    case "avatarSave": {
      const { thumbnail: _thumb, ...cfg } = op.avatar;
      void _thumb;
      await api(`/api/avatars/${op.avatar.id}?active=${op.active}`, { method: "PUT", body: JSON.stringify(cfg) });
      return;
    }
    case "avatarActive":
      await api(`/api/avatars/${op.id}/active`, { method: "POST" });
      return;
    case "avatarDelete":
      await api(`/api/avatars/${op.id}`, { method: "DELETE" });
      return;
    case "clearAll":
      await api("/api/data", { method: "DELETE" });
      return;
  }
}

async function pull() {
  const [e, p, pr, co, av] = await Promise.all([
    api("/api/entries"),
    api("/api/payments"),
    api("/api/profile"),
    api("/api/complaints"),
    api("/api/avatars"),
  ]);
  const avatars = av.ok ? ((await av.json()) as { avatars: AvatarConfig[]; active: string | null }) : null;
  const complaints = co.ok ? ((await co.json()) as Complaint[]) : null;
  const entries = (await e.json()) as Entry[];
  const payments = (await p.json()) as Payment[];
  const prof = (await pr.json()) as Record<string, string>;
  // Only replace the phone's copy if nothing new was queued while we were downloading.
  if (readOutbox().length) return;
  window.localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
  window.localStorage.setItem(PAYMENTS_KEY, JSON.stringify(payments));
  if (complaints) window.localStorage.setItem(COMPLAINTS_KEY, JSON.stringify(complaints));
  // Avatars: the server keeps the description; the small preview image stays on the phone.
  if (avatars && avatars.avatars.length) {
    const local = JSON.parse(window.localStorage.getItem(AVATARS_KEY) ?? "[]") as AvatarConfig[];
    const thumbs = new Map(local.map((a) => [a.id, a.thumbnail]));
    window.localStorage.setItem(AVATARS_KEY, JSON.stringify(avatars.avatars.map((a) => ({ ...a, thumbnail: thumbs.get(a.id) }))));
    if (avatars.active) window.localStorage.setItem(AVATAR_ACTIVE_KEY, avatars.active);
    window.dispatchEvent(new Event("hunarbol:avatars"));
  }
  window.localStorage.setItem(
    PROFILE_KEY,
    JSON.stringify({
      name: prof.name ?? "",
      phone: prof.phone ?? "",
      city: prof.city ?? "",
      skills: prof.skills ?? "",
      experience: prof.experience ?? "",
      dailyRate: prof.daily_rate ?? "",
      langs: prof.langs ?? "",
    }),
  );
}

/** Send the outbox, then pull the API's copy. Safe to call often; runs one at a time. */
export function sync(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (running) return running;
  running = (async () => {
    emit("syncing");
    try {
      let ops = readOutbox();
      while (ops.length) {
        await send(ops[0]);
        ops = readOutbox().slice(1);
        writeOutbox(ops);
      }
      await pull();
      emit(readOutbox().length ? "pending" : "synced");
    } catch {
      emit("offline");
    } finally {
      running = null;
    }
  })();
  return running;
}

/** One-time move of data saved before the API existed: queue every old record for upload. */
export function migrateLocalData() {
  if (window.localStorage.getItem(DEVICE_KEY)) return;
  deviceId();
  const ops: Op[] = [];
  try {
    for (const entry of JSON.parse(window.localStorage.getItem(ENTRIES_KEY) ?? "[]") as Entry[]) {
      // Upload the work as unpaid and replay the payments, so the API rebuilds the same balances.
      ops.push({ kind: "addEntry", entry: { ...entry, paid: 0 } });
    }
    const entries = JSON.parse(window.localStorage.getItem(ENTRIES_KEY) ?? "[]") as Entry[];
    const pays = JSON.parse(window.localStorage.getItem(PAYMENTS_KEY) ?? "[]") as Payment[];
    for (const payment of [...pays].reverse()) ops.push({ kind: "payment", payment });
    // Early versions marked days paid without logging the payment; add the missing amount once.
    const byEmp = new Map<string, number>();
    for (const e of entries) byEmp.set(e.employer, (byEmp.get(e.employer) ?? 0) + e.paid);
    for (const p of pays) byEmp.set(p.employer, (byEmp.get(p.employer) ?? 0) - p.amount);
    const today = new Date().toISOString().slice(0, 10);
    for (const [employer, gap] of byEmp) {
      if (gap > 0) ops.push({ kind: "payment", payment: { id: crypto.randomUUID(), date: today, employer, amount: gap } });
    }
    const active = window.localStorage.getItem(AVATAR_ACTIVE_KEY);
    for (const avatar of JSON.parse(window.localStorage.getItem(AVATARS_KEY) ?? "[]") as AvatarConfig[]) {
      ops.push({ kind: "avatarSave", avatar, active: avatar.id === active });
    }
    const prof = window.localStorage.getItem(PROFILE_KEY);
    if (prof) ops.push({ kind: "profile", profile: JSON.parse(prof) as Profile });
  } catch {
    /* nothing valid to move */
  }
  if (ops.length) writeOutbox(ops);
}
