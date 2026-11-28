"use client";

import { useEffect, useRef, useState } from "react";
import { MicButton } from "@/components/MicButton";
import { Waveform } from "@/components/Waveform";
import { ConfirmCard, draftToFields, type Fields } from "@/components/ConfirmCard";
import { EntryList } from "@/components/EntryList";
import { matchEmployer, PaymentConfirm, type PayDraft } from "@/components/PaymentConfirm";
import { createBestRecognizer, speak, type Recognizer } from "@/lib/speech";
import { parse, readAmount } from "@/lib/parse";
import { parseCorrection } from "@/lib/parseCorrection";
import { useI18n, type Key } from "@/lib/i18n";
import { addEntry, loadEntries, owedByEmployer, recordPayment, summarise, type Entry } from "@/lib/store";
import { useDataVersion } from "@/lib/useSync";
import { usePrefs } from "@/lib/prefs";
import { Button, ButtonLink, IconTile, INPUT, SectionTitle, StatCard, type TileTone } from "@/components/kit";
import { Tilt } from "@/components/Tilt";
import type { IconName } from "@/components/Icon";
import { Input } from "@/components/ui/input";
import { Icon } from "@/components/Icon";
import Link from "next/link";

// What the screen is waiting for. Listening is separate, so a card stays open while the worker answers it by voice.
type Mode = "idle" | "confirm" | "pay";
type Vars = Record<string, string | number>;
type Msg = { key: Key; vars?: Vars };

const FIELD_LABEL: Record<"employer" | "site" | "hours" | "amount", Key> = {
  employer: "labelEmployer",
  site: "labelSite",
  hours: "labelHours",
  amount: "labelAmount",
};

const EMPTY_FIELDS: Fields = { employer: "", site: "", hours: "", amount: "" };

export default function Home() {
  const { t, money, lang, speechLang } = useI18n();
  const speechRef = useRef(speechLang);
  speechRef.current = speechLang;
  const { prefs, ready } = usePrefs();
  const version = useDataVersion();
  useEffect(() => setEntries(loadEntries()), [version]);
  const speakRef = useRef(prefs.speakBack);
  speakRef.current = prefs.speakBack;
  const [entries, setEntries] = useState<Entry[]>([]);
  const [mode, setMode] = useState<Mode>("idle");
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  const [unsure, setUnsure] = useState<(keyof Fields)[]>([]);
  const [msg, setMsg] = useState<Msg>({ key: "micPrompt" });
  const [supported, setSupported] = useState(true);
  const recRef = useRef<Recognizer | null>(null);
  const transcriptRef = useRef("");
  const errorRef = useRef<Key | null>(null);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [pay, setPay] = useState<PayDraft>({ employer: "", amount: "" });
  // Bring the card that needs a yes/no into view, so it is not hidden below the fold on phones.
  useEffect(() => {
    if (mode === "pay" || mode === "confirm") document.getElementById("action-card")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [mode]);

  // Handlers created once (speech callbacks) read the latest translator and language through this ref.
  const tRef = useRef(t);
  const langRef = useRef(lang);
  tRef.current = t;
  langRef.current = lang;

  const say = (key: Key, vars?: Vars) => {
    setMsg({ key, vars });
    speakKey(key, vars);
  };

  function speakKey(key: Key, vars?: Vars) {
    // Speech output only for short confirmations, so the spoken line matches the screen.
    if (!speakRef.current) return;
    const text = tRef.current(key, vars);
    const locale = speechRef.current;
    speak(text, locale);
  }

  useEffect(() => {
    setEntries(loadEntries());
    let cancelled = false;
    // Recognition stays Hindi because the parser reads Hinglish. With Sarvam, "translit" mode
    // returns Hindi in Latin letters, which is the form the parser expects.
    void createBestRecognizer("hi-IN", "translit").then((rec) => {
      if (cancelled) return;
      if (!rec) {
        setSupported(false);
        return;
      }
      rec.onresult = (text) => {
        transcriptRef.current = text;
        setTranscript(text);
      };
      rec.onbusy = (b) => {
        setBusy(b);
        if (b) setMsg({ key: "transcribing" });
      };
      rec.onerror = (reason) => {
        errorRef.current = reason === "not-allowed" || reason === "service-not-allowed" ? "micBlocked" : "voiceNetError";
      };
      rec.onend = () => {
        setListening(false);
        const said = transcriptRef.current.trim();
        transcriptRef.current = "";
        const err = errorRef.current;
        errorRef.current = null;
        if (said) handleTextRef.current(said);
        else setMsg({ key: err ?? "heardNoSpeech" });
      };
      recRef.current = rec;
    });
    return () => {
      cancelled = true;
    };
    // handleText is stable enough for this prototype; it reads state through setters only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  function handleText(raw: string) {
    setTranscript(raw);

    // A card is waiting for a yes/no: treat what was said as a yes, a no, or a fix to one field.
    if (mode === "confirm" || mode === "pay") {
      const c = parseCorrection(raw, mode === "confirm" ? { site: fields.site, employer: fields.employer } : { employer: pay.employer });
      if (c.action === "yes") {
        if (mode === "confirm") save();
        else confirmPayment();
        return;
      }
      if (c.action === "no") {
        setMode("idle");
        say("cancelled");
        return;
      }
      if (c.action === "set") {
        const label = t(FIELD_LABEL[c.field]);
        const shown = c.field === "amount" ? money(Number(c.value)) : c.field === "hours" ? t("hoursUnit", { hours: c.value }) : c.value;
        if (mode === "confirm") {
          setFields({ ...fields, [c.field]: c.value });
          setUnsure(unsure.filter((u) => u !== c.field));
        } else if (c.field === "amount" || c.field === "employer") {
          setPay({ ...pay, [c.field]: c.value });
        }
        say("fieldChanged", { field: label, value: shown });
        return;
      }
      // Not a yes/no/fix: maybe a new sentence altogether, so read it normally below.
      const fresh = parse(raw);
      if (fresh.intent === "unknown") {
        say("correctionHint");
        return;
      }
    }

    const d = parse(raw);

    if (d.intent === "question") {
      const owed = owedByEmployer(loadEntries());
      const target = d.employer ? owed.filter((o) => o.employer === d.employer) : owed;
      const total = target.reduce((s, o) => s + o.owed, 0);
      if (total > 0) {
        const amount = money(total);
        if (d.employer) say("employerDue", { employer: d.employer, amount });
        else say("totalDueReply", { amount });
      } else {
        say("noDueReply");
      }
      return;
    }

    if (d.intent === "payment" && d.amount) {
      // Money is never saved straight from speech: show who paid and how much, and wait for a yes.
      setPay({ employer: d.employer ?? "", amount: String(d.amount) });
      setMode("pay");
      const { exact } = matchEmployer(d.employer ?? "", loadEntries());
      if (exact) say("payReadback", { employer: exact, amount: money(d.amount) });
      else say("whichEmployer");
      return;
    }

    if (d.intent === "workday") {
      setFields(draftToFields(d));
      const u: (keyof Fields)[] = [];
      if (d.amount === null) u.push("amount");
      if (d.employer === null) u.push("employer");
      if (d.hours === null) u.push("hours");
      if (d.site === null) u.push("site");
      setUnsure(u);
      setMode("confirm");
      // Read every key field back, amounts as numbers, so a mishearing is caught before saving.
      say("workReadback", {
        employer: d.employer ?? "—",
        site: d.site ?? "—",
        hours: d.hours ?? "—",
        amount: d.amount ? money(d.amount) : "—",
      });
      return;
    }

    setMsg({ key: "unknownIntent" });
    speakKey("unknownIntentSpeech");
  }

  const handleTextRef = useRef(handleText);
  handleTextRef.current = handleText;

  function confirmPayment() {
    const { exact } = matchEmployer(pay.employer, loadEntries());
    const amount = Number(pay.amount);
    if (!exact || !(amount > 0)) {
      say("whichEmployer");
      return;
    }
    setEntries(recordPayment(exact, amount));
    setMode("idle");
    say("paymentRecorded", { employer: exact, amount: money(amount) });
  }

  function save() {
    const amount = readAmount(fields.amount.split(" ")) ?? Number(fields.amount);
    const hours = fields.hours ? Number(fields.hours) : null;
    if (!fields.employer.trim() || !amount || amount <= 0) {
      setMsg({ key: "needNameAmount" });
      return;
    }
    if (hours !== null && (Number.isNaN(hours) || hours < 0 || hours > 24)) {
      setMsg({ key: "hoursRange" });
      return;
    }
    const entry: Entry = {
      id: crypto.randomUUID(),
      date: new Date().toISOString().slice(0, 10),
      employer: fields.employer.trim(),
      site: fields.site.trim(),
      hours,
      amount,
      paid: 0,
      transcript: transcript.slice(0, 500),
    };
    setEntries(addEntry(entry));
    setMode("idle");
    setFields(EMPTY_FIELDS);
    setTyped("");
    say("saved");
  }

  function toggleMic() {
    const rec = recRef.current;
    if (!rec) return;
    if (listening) {
      rec.stop();
      return;
    }
    transcriptRef.current = "";
    setTranscript("");
    setListening(true);
    setMsg({ key: "listening" });
    rec.start();
  }


  const owed = owedByEmployer(entries);
  const totalOwed = owed.reduce((s, o) => s + o.owed, 0);
  const sum = summarise(entries);
  const thisMonth = new Date().toISOString().slice(0, 7);
  const monthEarned = summarise(entries.filter((e) => e.date.startsWith(thisMonth))).earned;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
      {/* Left column: the voice capture, the main task of the app */}
      <div className="flex flex-col">
        {ready && !prefs.onboarded && (
          <Link
            href="/welcome"
            className="animate-rise mb-6 flex items-center gap-4 rounded-3xl bg-secondary p-4 border border-primary/20 transition hover:bg-secondary"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-saffron text-white">
              <Icon name="spark" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t("welcomeCardTitle")}</span>
              <span className="block text-sm text-muted-foreground">{t("welcomeCardSub")}</span>
            </span>
            <Icon name="chevron" className="h-4 w-4 text-muted-foreground/70" />
          </Link>
        )}

        <section className="surface-3d rounded-3xl bg-card/95 p-6 backdrop-blur md:p-8">
          <h1 className="text-center text-xl font-bold tracking-tight md:text-2xl">{t("homeTitle")}</h1>
          <div className="mt-6 flex flex-col items-center gap-4">
            {supported ? (
              <>
                <MicButton listening={listening} disabled={busy} onPress={toggleMic} startLabel={t("micStartAria")} stopLabel={t("micStopAria")} />
                <Waveform active={listening} />
              </>
            ) : (
              <p className="rounded-2xl bg-amber-50 p-4 text-center text-sm text-amber-900">{t("noMic")}</p>
            )}
            <p className="min-h-[3rem] text-center text-lg font-medium" aria-live="polite">
              {listening && transcript ? `"${transcript}"` : t(msg.key, msg.vars)}
            </p>
            <p className="text-center text-xs text-muted-foreground">{t("example")}</p>
          </div>

          <form
            className="mt-6 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) handleText(typed.trim());
              setTyped("");
            }}
          >
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={t("typeHere")}
              aria-label={t("typeAria")}
              className={`${INPUT} min-w-0 flex-1`}
            />
            <Button type="submit" variant="dark" className="shrink-0">{t("send")}</Button>
          </form>

          <Link href="/help" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            <Icon name="help" className="h-4 w-4" />
            {t("whatCanISay")}
          </Link>
        </section>


        {mode === "pay" && (
          <div id="action-card" className="mt-6 scroll-mt-24">
            <PaymentConfirm
              draft={pay}
              entries={entries}
              onChange={setPay}
              onConfirm={(employer, amount) => {
                setEntries(recordPayment(employer, amount));
                setMode("idle");
                say("paymentRecorded", { employer, amount: money(amount) });
              }}
              hint={t("correctionHint")}
              onCancel={() => {
                setMode("idle");
                say("cancelled");
              }}
            />
          </div>
        )}

        {mode === "confirm" && (
          <div id="action-card" className="mt-6 scroll-mt-24">
            <ConfirmCard
              fields={fields}
              unsure={unsure}
              onChange={setFields}
              onConfirm={save}
              hint={t("correctionHint")}
              onCancel={() => {
                setMode("idle");
                say("cancelled");
              }}
            />
          </div>
        )}

        <section className="mt-6" aria-labelledby="quick-title">
          <h2 id="quick-title" className="mb-3 text-sm font-semibold text-muted-foreground">{t("quickTitle")}</h2>
          <div className="grid grid-cols-2 gap-3">
            <QuickTile icon="mic" tone="saffron" title={t("quickWork")} sub={t("quickWorkSub")} onClick={() => { if (!listening) toggleMic(); }} />
            <QuickTile icon="dues" tone="sky" title={t("quickAsk")} sub={t("quickAskSub")} onClick={() => handleText("kitna baaki hai")} />
            <QuickTile icon="wallet" tone="leaf" title={t("quickPaid")} sub={t("quickPaidSub")} href="/hisaab" />
            <QuickTile icon="report" tone="violet" title={t("quickReport")} sub={t("quickReportSub")} href="/report" />
          </div>
        </section>
      </div>

      {/* Right column (below on phones): money summary and recent work */}
      <div className="flex flex-col gap-8">
        <Tilt className="rounded-3xl">
          <section className="surface-3d-dark relative overflow-hidden rounded-3xl bg-gradient-to-br from-[oklch(0.28_0.03_55)] to-foreground p-6 text-white md:p-8">
            {/* decorative 3D coins */}
            <span aria-hidden className="tile-3d animate-float absolute -right-4 -top-6 grid size-28 place-items-center rounded-full text-5xl font-bold opacity-90 md:size-32">₹</span>
            <span aria-hidden className="tile-3d animate-float absolute right-20 top-16 hidden size-12 place-items-center rounded-full text-xl font-bold opacity-70 [animation-delay:1.2s] sm:grid">₹</span>
            <p className="relative text-sm text-white/60">{t("totalDue")}</p>
            <p className="lift relative mt-1 text-4xl font-bold tracking-tight md:text-5xl">{money(totalOwed)}</p>
            <p className="relative mt-2 text-sm text-white/60">{owed.length ? t("fromEmployers", { n: owed.length }) : t("noneDue")}</p>
            <Link href="/hisaab" className="relative mt-5 inline-flex items-center gap-1 text-sm font-semibold text-saffron hover:underline">
              {t("seeDues")}
              <Icon name="chevron" className="size-4" />
            </Link>
          </section>
        </Tilt>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label={t("statThisMonth")} value={money(monthEarned)} icon="calendar" tone="saffron" />
          <StatCard label={t("statDays")} value={String(sum.days)} icon="work" />
          <StatCard label={t("statReceived")} value={money(sum.paid)} icon="check" tone="leaf" />
        </div>

        <section>
          <SectionTitle
            action={
              entries.length > 0 && (
                <Link href="/kaam" className="text-sm font-semibold text-primary hover:underline">
                  {t("seeAll")}
                </Link>
              )
            }
          >
            {t("recent")}
          </SectionTitle>
          <EntryList entries={entries} limit={5} />
          {entries.length === 0 && (
            <div className="mt-3 flex justify-center">
              <ButtonLink href="/help" variant="ghost" icon="help">
                {t("howItWorks")}
              </ButtonLink>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** A big, tappable 3D action tile for the most common jobs. */
function QuickTile({
  icon,
  tone,
  title,
  sub,
  href,
  onClick,
}: {
  icon: IconName;
  tone: TileTone;
  title: string;
  sub: string;
  href?: string;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <IconTile icon={icon} tone={tone} size="lg" />
      <span className="mt-3 block text-base font-bold leading-tight">{title}</span>
      <span className="mt-0.5 block text-xs text-muted-foreground">{sub}</span>
    </>
  );
  const cls =
    "surface-3d block h-full w-full rounded-2xl bg-card p-4 text-left transition hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <Tilt className="h-full rounded-2xl" max={8}>
      {href ? (
        <Link href={href} className={cls}>
          {inner}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={cls}>
          {inner}
        </button>
      )}
    </Tilt>
  );
}
