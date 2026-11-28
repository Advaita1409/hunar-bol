"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icon";
import { Button, ButtonLink, Card, ChoiceGrid, Chip, EmptyState, SectionTitle, StatCard } from "@/components/kit";
import { Progress } from "@/components/ui/progress";
import { buildCertificate, daysByMonth, lastYear, WELFARE_DAYS_GOAL, type CertLang } from "@/lib/certificate";
import { useI18n } from "@/lib/i18n";
import { EMPTY_PROFILE, loadProfile, type Profile } from "@/lib/profile";
import { employers, loadEntries, type Entry } from "@/lib/store";
import { useDataVersion } from "@/lib/useSync";

export default function WelfarePage() {
  const { t, month, lang } = useI18n();
  const version = useDataVersion();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [certLang, setCertLang] = useState<CertLang>(lang === "en" ? "en" : "hi");
  const [who, setWho] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setEntries(loadEntries());
    setProfile(loadProfile());
    setLoaded(true);
  }, [version]);

  const year = useMemo(() => lastYear(entries), [entries]);
  const months = useMemo(() => daysByMonth(entries), [entries]);
  const peak = Math.max(1, ...months.map((m) => m.days));
  const left = Math.max(0, WELFARE_DAYS_GOAL - year.days);
  const pct = Math.min(100, Math.round((year.days / WELFARE_DAYS_GOAL) * 100));
  const names = employers(year.entries);
  const cert = buildCertificate({ lang: certLang, profile, entries: year.entries, start: year.start, end: year.end, employer: who || undefined });

  if (!loaded) return null;

  return (
    <>
      <PageHeader
        title={t("welfareTitle")}
        sub={t("welfareSub")}
        actions={
          year.days > 0 && (
            <Button variant="dark" icon="print" onClick={() => window.print()}>
              {t("printReport")}
            </Button>
          )
        }
      />

      {entries.length === 0 ? (
        <EmptyState text={t("reportEmpty")} action={<ButtonLink href="/" variant="primary" icon="mic">{t("addByVoice")}</ButtonLink>} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
          <div className="no-print flex flex-col gap-6">
            <section className="surface-3d-dark rounded-3xl bg-gradient-to-br from-[oklch(0.28_0.03_55)] to-foreground p-6 text-white md:p-8">
              <p className="text-sm text-white/60">{t("welfareDaysLabel")}</p>
              <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums">
                {year.days}
                <span className="ml-2 text-xl font-medium text-white/50">/ {WELFARE_DAYS_GOAL}</span>
              </p>
              <Progress value={pct} aria-label={`${pct}%`} className="mt-4 h-3 bg-white/15 [&>[data-slot=progress-indicator]]:bg-saffron" />
              <p className="mt-3 text-sm font-semibold">
                {left === 0 ? (
                  <span className="text-emerald-300">{t("welfareDone")}</span>
                ) : (
                  <span className="text-saffron">{t("welfareLeft", { n: left })}</span>
                )}
              </p>
              <p className="mt-2 text-xs text-white/50">{t("welfareGoalNote", { n: WELFARE_DAYS_GOAL })}</p>
            </section>

            <div className="grid grid-cols-2 gap-3">
              <StatCard label={t("welfareEmployers")} value={String(names.length)} icon="work" tone="saffron" />
              <StatCard label={t("statThisMonth")} value={String(months[months.length - 1].days)} icon="calendar" />
            </div>

            <Card>
              <SectionTitle>{t("welfareByMonth")}</SectionTitle>
              {/* Simple bar chart: days worked each month, last 12 months */}
              <div className="flex h-36 items-end gap-1.5" role="img" aria-label={t("welfareByMonth")}>
                {months.map((m) => (
                  <div key={m.ym} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">{m.days || ""}</span>
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-saffron-deep to-saffron"
                      style={{ height: `${Math.max(3, (m.days / peak) * 100)}px`, opacity: m.days ? 1 : 0.25 }}
                      title={`${month(m.ym)}: ${m.days}`}
                    />
                    <span className="text-[10px] text-muted-foreground">{month(m.ym).slice(0, 3)}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <p className="text-sm font-semibold">{t("letterLang")}</p>
              <div className="mt-2">
                <ChoiceGrid
                  options={[
                    { value: "hi" as CertLang, label: "हिन्दी" },
                    { value: "en" as CertLang, label: "English" },
                  ]}
                  value={certLang}
                  onChange={setCertLang}
                />
              </div>
              {names.length > 1 && (
                <>
                  <p className="mt-4 text-sm font-semibold">{t("welfareFor")}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {["", ...names].map((n) => (
                      <Chip key={n || "all"} active={who === n} onClick={() => setWho(n)}>
                        {n || t("filterAll")}
                      </Chip>
                    ))}
                  </div>
                </>
              )}
              <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
                <Icon name="help" className="mt-0.5 size-4 text-primary" />
                {t("welfareHelp")}
              </p>
            </Card>
          </div>

          <article className="surface-3d rounded-2xl bg-card p-5 md:p-8 print:shadow-none" aria-label={t("welfareTitle")}>
            <pre className="whitespace-pre-wrap break-words font-sans text-[15px] leading-relaxed">{cert}</pre>
          </article>
        </div>
      )}
    </>
  );
}
