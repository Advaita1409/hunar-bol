// Prototype storage: entries live in this browser's localStorage. No account yet.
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
