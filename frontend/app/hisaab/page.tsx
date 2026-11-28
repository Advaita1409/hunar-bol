"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icon";
import { ButtonLink, EmptyState, SectionTitle, StatCard } from "@/components/kit";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { useI18n } from "@/lib/i18n";
import { employers, loadEntries, loadPayments, summarise, type Entry, type Payment } from "@/lib/store";
import { useDataVersion } from "@/lib/useSync";

export default function DuesPage() {
  const { t, money, date } = useI18n();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const version = useDataVersion();
  useEffect(() => {
    setEntries(loadEntries());
    setPayments(loadPayments());
  }, [version]);

  const all = summarise(entries);
  const rows = employers(entries)
    .map((name) => ({ name, ...summarise(entries.filter((e) => e.employer === name)) }))
    .sort((a, b) => b.due - a.due);

  return (
    <>
      <PageHeader title={t("duesTitle")} sub={t("duesSub")} />

      <div className="grid gap-3 sm:grid-cols-3">
        <section className="surface-3d-dark rounded-3xl bg-gradient-to-br from-[oklch(0.28_0.03_55)] to-foreground p-6 text-white sm:col-span-3 md:p-8 lg:col-span-1">
          <p className="text-sm text-white/60">{t("totalDue")}</p>
          <p className="mt-1 text-4xl font-bold tracking-tight md:text-5xl">{money(all.due)}</p>
          <p className="mt-2 text-sm text-white/60">{t("sayToAsk")}</p>
        </section>
        <div className="grid grid-cols-2 gap-3 sm:col-span-3 lg:col-span-2">
          <StatCard label={t("statEarned")} value={money(all.earned)} icon="rupee" tone="saffron" />
          <StatCard label={t("statReceived")} value={money(all.paid)} icon="check" tone="leaf" />
        </div>
      </div>

      <section className="mt-8">
        <SectionTitle>{t("byEmployer")}</SectionTitle>
        {rows.length === 0 ? (
          <EmptyState text={t("emptyDues")} action={<ButtonLink href="/" variant="primary" icon="mic">{t("addByVoice")}</ButtonLink>} />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => {
              const pct = r.earned ? Math.round((r.paid / r.earned) * 100) : 0;
              return (
                <li key={r.name}>
                  <Link
                    href={`/hisaab/employer?name=${encodeURIComponent(r.name)}`}
                    className="surface-3d block rounded-2xl bg-card p-5 transition hover:-translate-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-3">
                        <Avatar className="size-10">
                          <AvatarFallback className="bg-secondary font-bold text-secondary-foreground">{r.name.charAt(0).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{r.name}</span>
                          <span className="block text-xs text-muted-foreground">{t("daysCount", { n: r.days })}</span>
                        </span>
                      </span>
                      <Icon name="chevron" className="h-4 w-4 text-muted-foreground/60" />
                    </div>
                    <div className="mt-4 flex items-end justify-between">
                      <span className="text-xs text-muted-foreground">{t("totalDue")}</span>
                      <span className={`text-xl font-bold ${r.due > 0 ? "text-primary" : "text-leaf"}`}>{money(r.due)}</span>
                    </div>
                    <Progress value={pct} aria-label={t("paidShare", { pct })} className="mt-2 h-2 bg-muted [&>[data-slot=progress-indicator]]:bg-leaf" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {payments.length > 0 && (
        <section className="mt-8">
          <SectionTitle>{t("payments")}</SectionTitle>
          <ul className="surface-3d divide-y overflow-hidden rounded-2xl bg-card">
            {payments.slice(0, 10).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-4">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{p.employer}</span>
                  <span className="block text-sm text-muted-foreground">{date(p.date)}</span>
                </span>
                <span className="font-semibold text-leaf">+{money(p.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
