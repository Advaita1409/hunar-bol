"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { ConfirmDialog } from "@/components/Overlay";
import { Icon, type IconName } from "@/components/Icon";
import { Badge, Button, ButtonLink, Card, EmptyState, Field } from "@/components/kit";
import { useI18n } from "@/lib/i18n";
import { deleteEntry, loadEntries, updateEntry, type Entry } from "@/lib/store";
import { useDataVersion } from "@/lib/useSync";

function Detail() {
  const { t, money, date } = useI18n();
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const [entry, setEntry] = useState<Entry | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ employer: "", site: "", hours: "", amount: "", date: "" });
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const version = useDataVersion();
  useEffect(() => {
    if (!editing) setEntry(loadEntries().find((e) => e.id === id) ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, version]);

  const back = { href: "/kaam", label: t("navWork") };
  if (entry === undefined) return null;
  if (entry === null)
    return (
      <>
        <PageHeader title={t("entryMissing")} back={back} />
        <EmptyState text={t("entryMissingSub")} action={<ButtonLink href="/kaam">{t("navWork")}</ButtonLink>} />
      </>
    );

  const balance = entry.amount - entry.paid;

  function startEdit(e: Entry) {
    setDraft({ employer: e.employer, site: e.site, hours: e.hours?.toString() ?? "", amount: String(e.amount), date: e.date });
    setError("");
    setEditing(true);
  }

  function saveEdit(e: Entry) {
    const amount = Number(draft.amount);
    const hours = draft.hours ? Number(draft.hours) : null;
    if (!draft.employer.trim() || !amount || amount <= 0) return setError(t("needNameAmount"));
    if (hours !== null && (Number.isNaN(hours) || hours < 0 || hours > 24)) return setError(t("hoursRange"));
    const next: Entry = {
      ...e,
      employer: draft.employer.trim(),
      site: draft.site.trim(),
      hours,
      amount,
      paid: Math.min(e.paid, amount),
      date: draft.date || e.date,
    };
    updateEntry(next);
    setEntry(next);
    setEditing(false);
  }

  const facts: { icon: IconName; label: string; value: string }[] = [
    { icon: "calendar", label: t("labelDate"), value: date(entry.date) },
    { icon: "pin", label: t("labelSite"), value: entry.site || "—" },
    { icon: "clock", label: t("labelHours"), value: entry.hours ? t("hoursUnit", { hours: entry.hours }) : "—" },
    { icon: "check", label: t("labelPaid"), value: money(entry.paid) },
  ];

  return (
    <>
      <PageHeader
        title={entry.employer}
        sub={date(entry.date)}
        back={back}
        actions={
          !editing && (
            <>
              <Button variant="ghost" icon="edit" onClick={() => startEdit(entry)}>
                {t("edit")}
              </Button>
              <Button variant="ghost" icon="trash" onClick={() => setConfirmDelete(true)} className="text-red-700">
                {t("delete")}
              </Button>
            </>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <section className="surface-3d-dark rounded-3xl bg-gradient-to-br from-[oklch(0.28_0.03_55)] to-foreground p-6 text-white md:p-8">
            <p className="text-sm text-white/60">{t("labelAmount")}</p>
            <p className="mt-1 text-4xl font-bold tracking-tight md:text-5xl">{money(entry.amount)}</p>
            <div className="mt-4">
              {balance > 0 ? <Badge>{t("due", { amount: money(balance) })}</Badge> : <Badge tone="leaf">{t("paid")}</Badge>}
            </div>
          </section>

          {editing ? (
            <Card>
              <form
                className="grid gap-4 sm:grid-cols-2"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  saveEdit(entry);
                }}
              >
                <Field label={t("labelEmployer")} value={draft.employer} onChange={(e) => setDraft({ ...draft, employer: e.target.value })} />
                <Field label={t("labelSite")} value={draft.site} onChange={(e) => setDraft({ ...draft, site: e.target.value })} />
                <Field label={t("labelHours")} inputMode="numeric" value={draft.hours} onChange={(e) => setDraft({ ...draft, hours: e.target.value })} />
                <Field label={t("labelAmount")} inputMode="numeric" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} />
                <Field label={t("labelDate")} type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
                {error && <p className="text-sm font-semibold text-red-700 sm:col-span-2" role="alert">{error}</p>}
                <div className="grid grid-cols-2 gap-3 sm:col-span-2">
                  <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                    {t("cancel")}
                  </Button>
                  <Button type="submit" variant="success">
                    {t("saveChanges")}
                  </Button>
                </div>
              </form>
            </Card>
          ) : (
            <dl className="grid grid-cols-2 gap-3">
              {facts.map((f) => (
                <div key={f.label} className="surface-3d rounded-2xl bg-card p-4">
                  <dt className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <Icon name={f.icon} className="h-4 w-4" />
                    {f.label}
                  </dt>
                  <dd className="mt-1 font-semibold">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <Card>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground/80">
            <Icon name="mic" className="h-4 w-4" />
            {t("whatYouSaid")}
          </h2>
          <p className="mt-3 text-lg leading-relaxed">{entry.transcript ? `"${entry.transcript}"` : t("noTranscript")}</p>
          <ButtonLink href={`/hisaab/employer?name=${encodeURIComponent(entry.employer)}`} variant="ghost" className="mt-6 w-full sm:w-auto">
            {t("seeEmployer", { employer: entry.employer })}
          </ButtonLink>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={t("deleteEntryTitle")}
        body={t("deleteEntryBody")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        danger
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          deleteEntry(entry.id);
          router.push("/kaam");
        }}
      />
    </>
  );
}

export default function EntryDetailPage() {
  return (
    <Suspense>
      <Detail />
    </Suspense>
  );
}
