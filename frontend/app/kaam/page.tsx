"use client";

import { useEffect, useMemo, useState } from "react";
import { EntryRow } from "@/components/EntryList";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icon";
import { ButtonLink, Chip, EmptyState, INPUT, StatCard } from "@/components/kit";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { byMonth, employers, loadEntries, summarise, type Entry } from "@/lib/store";
import { useDataVersion } from "@/lib/useSync";

export default function WorkPage() {
  const { t, money, month } = useI18n();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [query, setQuery] = useState("");
  const [who, setWho] = useState<string>("");
  const version = useDataVersion();
  useEffect(() => setEntries(loadEntries()), [version]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(
      (e) => (!who || e.employer === who) && (!q || `${e.employer} ${e.site} ${e.transcript}`.toLowerCase().includes(q)),
    );
  }, [entries, query, who]);

  const sum = summarise(shown);
  const names = employers(entries);

  return (
    <>
      <PageHeader
        title={t("workTitle")}
        sub={`${t("workSub")} · ${t("totalRecords", { n: entries.length })}`}
        actions={
          <ButtonLink href="/" variant="primary" icon="mic">
            {t("addByVoice")}
          </ButtonLink>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label={t("statDays")} value={String(sum.days)} icon="calendar" />
        <StatCard label={t("statHours")} value={String(sum.hours)} icon="clock" />
        <StatCard label={t("statEarned")} value={money(sum.earned)} icon="rupee" tone="saffron" />
        <StatCard label={t("totalDue")} value={money(sum.due)} icon="dues" tone="dark" />
      </div>

      {entries.length > 0 && (
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative block md:w-80">
            <span className="sr-only">{t("searchLabel")}</span>
            <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground/70" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchLabel")} className={`${INPUT} pl-12`} />
          </label>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={t("filterEmployer")}>
            {["", ...names].map((n) => (
              <Chip key={n || "all"} active={who === n} onClick={() => setWho(n)}>
                {n || t("filterAll")}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 space-y-8">
        {entries.length === 0 ? (
          <EmptyState text={t("noRecords")} action={<ButtonLink href="/" variant="primary" icon="mic">{t("addByVoice")}</ButtonLink>} />
        ) : shown.length === 0 ? (
          <p className="rounded-2xl bg-card/70 p-5 text-center text-muted-foreground">{t("noMatch")}</p>
        ) : (
          byMonth(shown).map(([ym, list]) => (
            <section key={ym}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-muted-foreground">{month(ym)}</h2>
                <span className="text-sm font-semibold text-muted-foreground">{money(summarise(list).earned)}</span>
              </div>
              <ul className="grid gap-3 lg:grid-cols-2">
                {list.map((e) => (
                  <li key={e.id}>
                    <EntryRow e={e} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  );
}
