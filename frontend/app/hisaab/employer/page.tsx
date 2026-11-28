"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { EntryRow } from "@/components/EntryList";
import { ConfirmDialog } from "@/components/Overlay";
import { Button, ButtonLink, Card, EmptyState, Field, IconTile, SectionTitle, StatCard } from "@/components/kit";
import { useI18n } from "@/lib/i18n";
import { toast } from "sonner";
import { useDataVersion } from "@/lib/useSync";
import { loadComplaints, loadEntries, loadPayments, newestFirst, recordPayment, summarise, type Entry, type Payment } from "@/lib/store";

function EmployerDetail() {
  const { t, money, date } = useI18n();
  const name = useSearchParams().get("name") ?? "";
  const [entries, setEntries] = useState<Entry[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [loaded, setLoaded] = useState(false);

  function refresh() {
    setEntries(loadEntries().filter((e) => e.employer === name));
    setPayments(loadPayments().filter((p) => p.employer === name));
    setLoaded(true);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const version = useDataVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(refresh, [name, version]);

  const back = { href: "/hisaab", label: t("navDues") };
  const sum = summarise(entries);
  const lastComplaint = loaded ? loadComplaints().find((c) => c.employer === name) : undefined;
  const value = Number(amount);

  if (!loaded) return null;
  if (!name || entries.length === 0)
    return (
      <>
        <PageHeader title={name || t("navDues")} back={back} />
        <EmptyState text={t("employerMissing")} action={<ButtonLink href="/hisaab">{t("navDues")}</ButtonLink>} />
      </>
    );

  return (
    <>
      <PageHeader title={name} sub={t("daysCount", { n: sum.days })} back={back} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-6">
          <section className="surface-3d-dark rounded-3xl bg-gradient-to-br from-[oklch(0.28_0.03_55)] to-foreground p-6 text-white md:p-8">
            <p className="text-sm text-white/60">{t("totalDue")}</p>
            <p className="mt-1 text-4xl font-bold tracking-tight md:text-5xl">{money(sum.due)}</p>
          </section>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label={t("statEarned")} value={money(sum.earned)} icon="rupee" tone="saffron" />
            <StatCard label={t("statReceived")} value={money(sum.paid)} icon="check" tone="leaf" />
          </div>

          {sum.due > 0 && (
            <Card className="border-amber-300/60 bg-amber-50/60">
              <div className="flex items-start gap-3">
                <IconTile icon="complaint" tone="saffron" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{t("makeComplaint")}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{t("makeComplaintSub", { amount: money(sum.due) })}</p>
                  {lastComplaint && <p className="mt-1 text-xs font-medium text-amber-800">{t("complaintLast", { date: date(lastComplaint.created_at.slice(0, 10)) })}</p>}
                </div>
              </div>
              <ButtonLink href={`/complaint?employer=${encodeURIComponent(name)}`} variant="primary" icon="complaint" className="mt-4 w-full">
                {t("makeComplaint")}
              </ButtonLink>
            </Card>
          )}

          <Card>
            <h2 className="font-semibold">{t("recordPayment")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("recordPaymentHint", { employer: name })}</p>
            <form
              className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                setDone("");
                if (!value || value <= 0) return setError(t("amountRequired"));
                if (value > sum.due) return setError(t("amountTooHigh", { amount: money(sum.due) }));
                setError("");
                setConfirming(true);
              }}
            >
              <div className="flex-1">
                <Field label={t("labelAmount")} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))} />
              </div>
              <Button type="submit" variant="success" disabled={sum.due <= 0}>
                {t("recordPaymentBtn")}
              </Button>
            </form>
            {error && <p className="mt-2 text-sm font-semibold text-red-700" role="alert">{error}</p>}
            {done && <p className="mt-2 text-sm font-semibold text-leaf" role="status">{done}</p>}
          </Card>

          {payments.length > 0 && (
            <section>
              <SectionTitle>{t("payments")}</SectionTitle>
              <ul className="surface-3d divide-y overflow-hidden rounded-2xl bg-card">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-5 py-4">
                    <span className="text-sm text-muted-foreground">{date(p.date)}</span>
                    <span className="font-semibold text-leaf">+{money(p.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section>
          <SectionTitle>{t("workDays")}</SectionTitle>
          <ul className="space-y-3">
            {newestFirst(entries).map((e) => (
              <li key={e.id}>
                <EntryRow e={e} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ConfirmDialog
        open={confirming}
        title={t("confirmPaymentTitle", { amount: money(value || 0), employer: name })}
        body={t("confirmPaymentBody")}
        confirmLabel={t("yesSave")}
        cancelLabel={t("cancel")}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          recordPayment(name, value);
          setConfirming(false);
          setAmount("");
          setDone(t("paymentRecorded", { employer: name, amount: money(value) }));
          toast.success(t("paymentRecorded", { employer: name, amount: money(value) }));
          refresh();
        }}
      />
    </>
  );
}

export default function EmployerPage() {
  return (
    <Suspense>
      <EmployerDetail />
    </Suspense>
  );
}
