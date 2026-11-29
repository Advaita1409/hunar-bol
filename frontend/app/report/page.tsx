"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Button, Chip, EmptyState, ButtonLink, StatCard } from "@/components/kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n } from "@/lib/i18n";
import { loadProfile, type Profile } from "@/lib/profile";
import { byMonth, employers, loadEntries, newestFirst, summarise, type Entry } from "@/lib/store";
import { useDataVersion } from "@/lib/useSync";

export default function ReportPage() {
  const { t, money, date, month } = useI18n();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ym, setYm] = useState("");

  const version = useDataVersion();
  useEffect(() => {
    const all = loadEntries();
    setEntries(all);
    setProfile(loadProfile());
    setYm((cur) => cur || (byMonth(all)[0]?.[0] ?? new Date().toISOString().slice(0, 7)));
  }, [version]);

  const months = useMemo(() => byMonth(entries).map(([k]) => k), [entries]);
  const list = newestFirst(entries.filter((e) => e.date.startsWith(ym)));
  const sum = summarise(list);

  return (
    <>
      <PageHeader
        title={t("reportTitle")}
        sub={t("reportSub")}
        actions={
          list.length > 0 && (
            <Button variant="dark" icon="print" onClick={() => window.print()}>
              {t("printReport")}
            </Button>
          )
        }
      />

      {entries.length === 0 ? (
        <EmptyState text={t("reportEmpty")} action={<ButtonLink href="/" variant="primary" icon="mic">{t("addByVoice")}</ButtonLink>} />
      ) : (
        <>
          <div className="no-print -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={t("pickMonth")}>
            {months.map((m) => (
              <Chip key={m} active={ym === m} onClick={() => setYm(m)}>
                {month(m)}
              </Chip>
            ))}
          </div>

          <article className="surface-3d rounded-2xl bg-card p-5 md:p-8">
            <header className="flex flex-col gap-2 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("reportHeading")}</p>
                <h2 className="mt-1 text-2xl font-bold">{month(ym)}</h2>
              </div>
              <div className="text-sm text-muted-foreground sm:text-right">
                <p className="font-semibold text-foreground">{profile?.name || t("profileNamePlaceholder")}</p>
                {profile?.phone && <p>{profile.phone}</p>}
                {profile?.city && <p>{profile.city}</p>}
              </div>
            </header>

            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatCard label={t("statDays")} value={String(sum.days)} />
              <StatCard label={t("statEarned")} value={money(sum.earned)} tone="saffron" />
              <StatCard label={t("statReceived")} value={money(sum.paid)} tone="leaf" />
              <StatCard label={t("totalDue")} value={money(sum.due)} tone="dark" />
            </div>

            {/* Cards on phones, a table from tablet width up */}
            <ul className="mt-6 space-y-3 md:hidden">
              {list.map((e) => (
                <li key={e.id} className="rounded-xl border bg-muted/50 p-4">
                  <div className="flex justify-between gap-3 font-semibold">
                    <span className="truncate">{e.employer}</span>
                    <span>{money(e.amount)}</span>
                  </div>
                  <div className="mt-1 flex justify-between gap-3 text-sm text-muted-foreground">
                    <span>
                      {date(e.date)} · {e.site || t("siteFallback")}
                    </span>
                    <span>{e.amount - e.paid > 0 ? t("due", { amount: money(e.amount - e.paid) }) : t("paid")}</span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-6 hidden overflow-hidden rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("labelDate")}</TableHead>
                    <TableHead>{t("labelEmployer")}</TableHead>
                    <TableHead>{t("labelSite")}</TableHead>
                    <TableHead className="text-right">{t("labelHours")}</TableHead>
                    <TableHead className="text-right">{t("labelAmount")}</TableHead>
                    <TableHead className="text-right">{t("labelPaid")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{date(e.date)}</TableCell>
                      <TableCell className="font-semibold">{e.employer}</TableCell>
                      <TableCell>{e.site || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{e.hours ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{money(e.amount)}</TableCell>
                      <TableCell className="text-right tabular-nums">{money(e.paid)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <footer className="mt-6 text-xs text-muted-foreground">
              {t("reportFooter", { n: employers(list).length })}
            </footer>
          </article>
        </>
      )}
    </>
  );
}
