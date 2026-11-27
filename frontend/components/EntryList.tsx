import type { Entry } from "@/lib/store";

export function EntryList({ entries }: { entries: Entry[] }) {
  if (entries.length === 0) {
    return <p className="rounded-2xl bg-white/60 p-5 text-center text-ink/60">Abhi koi kaam ka record nahi hai. Bolkar shuru karein.</p>;
  }
  return (
    <ul className="space-y-3">
      {entries.slice(0, 6).map((e) => {
        const balance = e.amount - e.paid;
        return (
          <li key={e.id} className="animate-rise flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-black/5">
            <div>
              <p className="font-semibold">{e.employer} <span className="font-normal text-ink/50">· {e.site || "Site"}</span></p>
              <p className="text-sm text-ink/55">{e.date}{e.hours ? ` · ${e.hours} ghante` : ""}</p>
            </div>
            <div className="text-right">
              <p className="font-semibold">₹{e.amount.toLocaleString("en-IN")}</p>
              <span className={`text-xs font-medium ${balance > 0 ? "text-saffron-deep" : "text-leaf"}`}>
                {balance > 0 ? `Baaki ₹${balance.toLocaleString("en-IN")}` : "Mil gaya"}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
