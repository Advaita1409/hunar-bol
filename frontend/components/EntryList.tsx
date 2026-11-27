"use client";

import type { Entry } from "@/lib/store";
import { useI18n } from "@/lib/i18n";

export function EntryList({ entries }: { entries: Entry[] }) {
  const { t, money } = useI18n();
  if (entries.length === 0) {
    return <p className="rounded-2xl bg-white/60 p-5 text-center text-ink/60">{t("noRecords")}</p>;
  }
  return (
    <ul className="space-y-3">
      {entries.slice(0, 6).map((e) => {
        const balance = e.amount - e.paid;
        return (
          <li key={e.id} className="animate-rise flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-black/5">
            <div>
              <p className="font-semibold">
                {e.employer} <span className="font-normal text-ink/50">· {e.site || t("siteFallback")}</span>
              </p>
              <p className="text-sm text-ink/55">
                {e.date}
                {e.hours ? ` · ${t("hoursUnit", { hours: e.hours })}` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold">{money(e.amount)}</p>
              <span className={`text-xs font-medium ${balance > 0 ? "text-saffron-deep" : "text-leaf"}`}>
                {balance > 0 ? t("due", { amount: money(balance) }) : t("paid")}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
