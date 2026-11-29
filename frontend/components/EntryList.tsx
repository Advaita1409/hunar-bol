"use client";

import Link from "next/link";
import { newestFirst, type Entry } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { EmptyState } from "@/components/kit";

export function EntryRow({ e }: { e: Entry }) {
  const { t, money, date } = useI18n();
  const balance = e.amount - e.paid;
  return (
    <Link
      href={`/kaam/detail?id=${encodeURIComponent(e.id)}`}
      className="animate-rise flex items-center justify-between gap-3 surface-3d rounded-2xl bg-card p-4 transition hover:-translate-y-0.5"
    >
      <div className="min-w-0">
        <p className="truncate font-semibold">
          {e.employer} <span className="font-normal text-muted-foreground">· {e.site || t("siteFallback")}</span>
        </p>
        <p className="text-sm text-muted-foreground">
          {date(e.date)}
          {e.hours ? ` · ${t("hoursUnit", { hours: e.hours })}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-right">
        <div>
          <p className="font-semibold">{money(e.amount)}</p>
          <span className={`text-xs font-medium ${balance > 0 ? "text-primary" : "text-leaf"}`}>
            {balance > 0 ? t("due", { amount: money(balance) }) : t("paid")}
          </span>
        </div>
        <Icon name="chevron" className="h-4 w-4 text-muted-foreground/60" />
      </div>
    </Link>
  );
}

export function EntryList({ entries, limit = 6, grid }: { entries: Entry[]; limit?: number; grid?: boolean }) {
  const { t } = useI18n();
  if (entries.length === 0) return <EmptyState text={t("noRecords")} />;
  return (
    <ul className={grid ? "grid gap-3 lg:grid-cols-2" : "space-y-3"}>
      {newestFirst(entries)
        .slice(0, limit)
        .map((e) => (
          <li key={e.id}>
            <EntryRow e={e} />
          </li>
        ))}
    </ul>
  );
}
