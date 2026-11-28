// Data lives on the phone (localStorage) first and is synced to the API by lib/sync.ts.
import { enqueue } from "@/lib/sync";
export type Entry = {
  id: string;
  date: string; // YYYY-MM-DD
  employer: string;
  site: string;
  hours: number | null;
  amount: number;
  paid: number;
  transcript: string;
};

const KEY = "hunarbol.entries.v1";

export function loadEntries(): Entry[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as Entry[];
  } catch {
    return [];
  }
}

export function saveEntries(entries: Entry[]) {
  window.localStorage.setItem(KEY, JSON.stringify(entries));
}

export function owedByEmployer(entries: Entry[]) {
  const map = new Map<string, { owed: number; days: number }>();
  for (const e of entries) {
    const balance = e.amount - e.paid;
    if (balance <= 0) continue;
    const cur = map.get(e.employer) ?? { owed: 0, days: 0 };
    map.set(e.employer, { owed: cur.owed + balance, days: cur.days + 1 });
  }
  return [...map.entries()].map(([employer, v]) => ({ employer, ...v }));
}

// Apply a payment to the oldest unpaid entries first.
export function applyPayment(entries: Entry[], employer: string, amount: number): Entry[] {
  let left = amount;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  for (const e of sorted) {
    if (e.employer !== employer || left <= 0) continue;
    const due = e.amount - e.paid;
    const pay = Math.min(due, left);
    e.paid += pay;
    left -= pay;
  }
  return sorted;
}

// ---- Edits, payments log and summaries used by the detail screens ----

export type Payment = { id: string; date: string; employer: string; amount: number };
const PAY_KEY = "hunarbol.payments.v1";

export function loadPayments(): Payment[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(PAY_KEY) ?? "[]") as Payment[];
  } catch {
    return [];
  }
}

function logPayment(employer: string, amount: number): Payment {
  const p: Payment = { id: crypto.randomUUID(), date: new Date().toISOString().slice(0, 10), employer, amount };
  window.localStorage.setItem(PAY_KEY, JSON.stringify([p, ...loadPayments()]));
  return p;
}

/** Saves a new workday on the phone and queues it for the API. */
export function addEntry(entry: Entry): Entry[] {
  const next = [entry, ...loadEntries()];
  saveEntries(next);
  enqueue({ kind: "addEntry", entry });
  return next;
}

/** Applies a payment to the oldest unpaid days, saves it and records it in the log. */
export function recordPayment(employer: string, amount: number): Entry[] {
  const next = applyPayment(loadEntries(), employer, amount);
  saveEntries(next);
  enqueue({ kind: "payment", payment: logPayment(employer, amount) });
  return next;
}

export function updateEntry(entry: Entry) {
  saveEntries(loadEntries().map((e) => (e.id === entry.id ? entry : e)));
  enqueue({ kind: "updateEntry", entry });
}

export function deleteEntry(id: string) {
  saveEntries(loadEntries().filter((e) => e.id !== id));
  enqueue({ kind: "deleteEntry", id });
}

/** Deletes work, payments and profile on the phone and on the API. */
export function clearAll() {
  window.localStorage.removeItem(KEY);
  window.localStorage.removeItem(PAY_KEY);
  window.localStorage.removeItem("hunarbol.profile.v1");
  window.localStorage.removeItem(COMPLAINT_KEY);
  window.localStorage.removeItem("hunarbol.avatars.v1");
  window.localStorage.removeItem("hunarbol.avatar.active.v1");
  enqueue({ kind: "clearAll" });
}

export function newestFirst(entries: Entry[]) {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}

export function summarise(entries: Entry[]) {
  let earned = 0;
  let paid = 0;
  let hours = 0;
  for (const e of entries) {
    earned += e.amount;
    paid += e.paid;
    hours += e.hours ?? 0;
  }
  return { days: entries.length, earned, paid, due: earned - paid, hours };
}

export function employers(entries: Entry[]) {
  return [...new Set(entries.map((e) => e.employer))].sort();
}

/** Groups entries by month key YYYY-MM, newest month first. */
export function byMonth(entries: Entry[]) {
  const map = new Map<string, Entry[]>();
  for (const e of newestFirst(entries)) {
    const k = e.date.slice(0, 7);
    map.set(k, [...(map.get(k) ?? []), e]);
  }
  return [...map.entries()];
}

// ---- Wage complaints made from the app (a record of when each was filed) ----

export type Complaint = { id: string; employer: string; amount_due: number; days: number; channel: string; created_at: string };
const COMPLAINT_KEY = "hunarbol.complaints.v1";

export function loadComplaints(): Complaint[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(COMPLAINT_KEY) ?? "[]") as Complaint[];
  } catch {
    return [];
  }
}

export function recordComplaint(employer: string, amountDue: number, days: number, channel: "print" | "share" | "copy") {
  const c: Complaint = {
    id: crypto.randomUUID(),
    employer,
    amount_due: amountDue,
    days,
    channel,
    created_at: new Date().toISOString().replace("T", " ").slice(0, 19),
  };
  window.localStorage.setItem(COMPLAINT_KEY, JSON.stringify([c, ...loadComplaints()]));
  enqueue({ kind: "complaint", complaint: c });
  return c;
}
