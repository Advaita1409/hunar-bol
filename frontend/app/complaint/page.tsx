"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icon";
import { Badge, Button, ButtonLink, Card, ChoiceGrid, EmptyState, Field, StatCard } from "@/components/kit";
import { useI18n } from "@/lib/i18n";
import { buildLetter, type LetterLang } from "@/lib/letter";
import { loadProfile, EMPTY_PROFILE, type Profile } from "@/lib/profile";
import { loadComplaints, loadEntries, recordComplaint, type Complaint, type Entry } from "@/lib/store";
import { useDataVersion } from "@/lib/useSync";

function ComplaintBuilder() {
  const { t, money, date, lang } = useI18n();
  const employer = useSearchParams().get("employer") ?? "";
  const version = useDataVersion();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [past, setPast] = useState<Complaint[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [letterLang, setLetterLang] = useState<LetterLang>(lang === "en" ? "en" : "hi");
  const [to, setTo] = useState("");

  useEffect(() => {
    setEntries(loadEntries().filter((e) => e.employer === employer));
    setProfile(loadProfile());
    setPast(loadComplaints().filter((c) => c.employer === employer));
    setLoaded(true);
  }, [employer, version]);

  // Default addressee in the letter's language, until the worker types their own.
  const toDefault = letterLang === "hi" ? "श्रम अधिकारी,\nज़िला श्रम कार्यालय" : "The Labour Officer,\nDistrict Labour Office";
  const unpaid = useMemo(() => [...entries].filter((e) => e.amount > e.paid).sort((a, b) => a.date.localeCompare(b.date)), [entries]);
  const totalDue = unpaid.reduce((s, e) => s + e.amount - e.paid, 0);
  const letter = buildLetter({ lang: letterLang, to: to.trim() || toDefault, employer, profile, unpaid, totalDue, today: new Date().toISOString().slice(0, 10) });

  function filed(channel: "print" | "share" | "copy") {
    const c = recordComplaint(employer, totalDue, unpaid.length, channel);
    setPast((p) => [c, ...p]);
  }

  async function share() {
    filed("share");
    if (navigator.share) {
      try {
        await navigator.share({ title: t("complaintTitle"), text: letter });
        return;
      } catch {
        /* closed the share sheet; fall back to WhatsApp below only if sharing is unsupported */
        return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(letter)}`, "_blank", "noopener");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter);
      filed("copy");
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  }

  const back = { href: employer ? `/hisaab/employer?name=${encodeURIComponent(employer)}` : "/hisaab", label: employer || t("navDues") };
  if (!loaded) return null;
  if (!employer || unpaid.length === 0)
    return (
      <>
        <PageHeader title={t("complaintTitle")} back={back} />
        <EmptyState text={t("complaintNoDue")} action={<ButtonLink href="/hisaab">{t("navDues")}</ButtonLink>} />
      </>
    );

  return (
    <>
      <PageHeader
        title={t("complaintTitle")}
        sub={t("complaintSub", { employer })}
        back={back}
        actions={
          <Button variant="dark" icon="print" onClick={() => { filed("print"); window.print(); }}>
            {t("printReport")}
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start">
        <div className="no-print flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <StatCard label={t("totalDue")} value={money(totalDue)} icon="rupee" tone="dark" />
            <StatCard label={t("statDays")} value={String(unpaid.length)} icon="calendar" tone="saffron" />
          </div>

          <Card>
            <p className="text-sm font-semibold">{t("letterLang")}</p>
            <div className="mt-2">
              <ChoiceGrid
                options={[
                  { value: "hi" as LetterLang, label: "हिन्दी" },
                  { value: "en" as LetterLang, label: "English" },
                ]}
                value={letterLang}
                onChange={setLetterLang}
              />
            </div>
            <div className="mt-4">
              <Field label={t("complaintTo")} hint={t("complaintToHint")} value={to} placeholder={toDefault.replace(/,?\n/g, ", ")} onChange={(e) => setTo(e.target.value)} />
            </div>
            {!profile.name && (
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                {t("complaintAddProfile")}{" "}
                <a href="/profile" className="font-semibold underline">
                  {t("navProfile")}
                </a>
              </p>
            )}
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="success" icon="send" onClick={share}>
              {t("shareLetter")}
            </Button>
            <Button variant="ghost" icon="copy" onClick={copy}>
              {t("copyLetter")}
            </Button>
          </div>

          <Card>
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Icon name="help" className="mt-0.5 size-4 text-primary" />
              {t("complaintHelp")}
            </p>
            {past.length > 0 && (
              <ul className="mt-4 space-y-2 border-t pt-4 text-sm">
                {past.slice(0, 5).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2">
                    <span>{date(c.created_at.slice(0, 10))}</span>
                    <span className="flex items-center gap-2">
                      {money(c.amount_due)}
                      <Badge tone="ink">{t(c.channel === "print" ? "printReport" : c.channel === "share" ? "shareLetter" : "copyLetter")}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <article className="surface-3d rounded-2xl bg-card p-5 md:p-8 print:shadow-none" aria-label={t("complaintTitle")}>
          <pre className="whitespace-pre-wrap break-words font-sans text-[15px] leading-relaxed">{letter}</pre>
        </article>
      </div>
    </>
  );
}

export default function ComplaintPage() {
  return (
    <Suspense>
      <ComplaintBuilder />
    </Suspense>
  );
}
