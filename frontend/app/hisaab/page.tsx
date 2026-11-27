"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { useI18n } from "@/lib/i18n";
import { loadEntries, owedByEmployer } from "@/lib/store";

type Row = { employer: string; owed: number };

export default function DuesPage() {
  const { t, money } = useI18n();
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => setRows(owedByEmployer(loadEntries())), []);
  const total = rows.reduce((s, r) => s + r.owed, 0);

  return (
    <>
      <PageHeader title={t("duesTitle")} sub={t("duesSub")} />
      <section className="rounded-[28px] bg-ink p-6 text-white md:p-8">
        <p className="text-sm text-white/60">{t("totalDue")}</p>
        <p className="mt-1 text-4xl font-bold tracking-tight md:text-5xl">{money(total)}</p>
      </section>
      <section className="mt-6 md:mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink/50">{t("payments")}</h2>
        {rows.length === 0 ? (
          <p className="rounded-2xl bg-white/60 p-5 text-center text-ink/60">{t("emptyDues")}</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => (
              <li key={r.employer} className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-black/5">
                <span className="font-semibold">{r.employer}</span>
                <span className="font-semibold text-saffron-deep">{money(r.owed)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
