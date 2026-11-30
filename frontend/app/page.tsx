"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, useAuth } from "@/lib/auth";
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
import { Button, INPUT } from "@/components/kit";
import { AvatarStage } from "@/components/avatar/AvatarStage";
import { useActiveAvatar } from "@/lib/avatar/useAvatar";
import { getProfession } from "@/lib/avatar/professions";
import { PENDING_COMMAND_KEY } from "@/components/assistant/Assistant";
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
  const { avatar } = useActiveAvatar();
  // Home is the worker's voice ledger; a customer's home is their jobs.
  const { state: authState, role } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (authState === "signed-in" && role === "seeker") router.replace("/jobs");
  }, [authState, role, router]);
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
    // Listen in the person's language. Hindi/Hinglish come back in Latin letters (the parser's form);
    // other languages are rewritten to Hinglish by the server's AI before parsing (see onend).
    void createBestRecognizer(speechLang, lang === "hi" || lang === "hinglish" ? "translit" : "transcribe").then((rec) => {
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
        if (said) void toParserText(said).then((txt) => handleTextRef.current(txt));
        else setMsg({ key: err ?? "heardNoSpeech" });
      };
      recRef.current = rec;
    });
    return () => {
      cancelled = true;
      recRef.current?.stop();
    };
    // handleText is stable enough for this prototype; it reads state through setters only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speechLang, lang]);

  /** Any script the parser can't read (Tamil, Bengali, Devanagari…) → Hinglish via the server AI. */
  async function toParserText(raw: string): Promise<string> {
    if (!/[^\u0000-\u024F]/.test(raw)) return raw;
    try {
      return (await api<{ text: string }>("/api/ai/normalize", { method: "POST", json: { text: raw, lang }, signal: AbortSignal.timeout(15_000) })).text || raw;
    } catch {
      return raw;
    }
  }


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

  // Work or payment sentences said to the assistant on any screen arrive here.
  useEffect(() => {
    const run = () => {
      const cmd = window.sessionStorage.getItem(PENDING_COMMAND_KEY);
      if (!cmd) return;
      window.sessionStorage.removeItem(PENDING_COMMAND_KEY);
      handleTextRef.current(cmd);
    };
    run();
    window.addEventListener("hunarbol:command", run);
    return () => window.removeEventListener("hunarbol:command", run);
  }, []);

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
  const monthEntries = entries.filter((e) => e.date.startsWith(thisMonth));
  const month = summarise(monthEntries);
  const prof = avatar ? getProfession(avatar.profession) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-10">
      {/* ── Identity: the worker's avatar is the heart of Home ── */}
      <section className="studio relative overflow-hidden rounded-xl border border-border lg:sticky lg:top-24" aria-label={t("navAvatar")}>
        {avatar ? (
          <>
            <div className="flex items-start justify-between p-4 pb-0 md:p-5 md:pb-0">
              <div className="min-w-0">
                <p className="label-mono text-muted-foreground">{t(prof!.label as Key)}</p>
                <h1 className="font-display mt-0.5 truncate text-3xl font-extrabold md:text-4xl">{avatar.name || t("helloGuest")}</h1>
                {avatar.traits.length > 0 && (
                  <p className="label-mono mt-1 text-leaf">{avatar.traits.map((x) => t(`trait_${x}` as Key)).join(" · ")}</p>
                )}
              </div>
            </div>
            <div className="h-[36vh] min-h-[260px] lg:h-[52vh]">
              <AvatarStage avatar={avatar} angle="front" framing="portrait" label={`${avatar.name}, ${t(prof!.label as Key)}`} />
            </div>
            <div className="grid grid-cols-2 border-t border-border bg-background/70">
              <Link href="/avatar" className="flex h-12 items-center justify-center gap-2 text-sm font-semibold hover:bg-muted">
                <Icon name="edit" className="size-4" />
                {t("avEdit")}
              </Link>
              <Link href="/profile" className="flex h-12 items-center justify-center gap-2 border-l border-border text-sm font-semibold hover:bg-muted">
                <Icon name="profile" className="size-4" />
                {t("navProfile")}
              </Link>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-start gap-4 p-6 md:p-8">
            <p className="label-mono text-leaf">{t("navAvatar")}</p>
            <h1 className="font-display text-3xl font-extrabold md:text-4xl">{t("avNoneYet")}</h1>
            <p className="max-w-sm text-muted-foreground">{t("avNoneYetSub")}</p>
            <Link href={ready && !prefs.onboarded ? "/welcome" : "/avatar"} className="key-3d mt-2 inline-flex h-12 items-center gap-2 rounded-md bg-saffron px-5 font-bold text-foreground [--key-edge:oklch(0.55_0.12_122)]">
              <Icon name="spark" className="size-4" />
              {t("avNoneYet")}
            </Link>
          </div>
        )}
      </section>

      {/* ── Work, organised around the worker ── */}
      <div className="flex min-w-0 flex-col gap-6">
        <section aria-labelledby="talk-title">
          <h2 id="talk-title" className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
            {t("homeTitle")}
          </h2>
          <div className="mt-5 flex items-center gap-4">
            {supported ? (
              <MicButton listening={listening} disabled={busy} onPress={toggleMic} startLabel={t("micStartAria")} stopLabel={t("micStopAria")} />
            ) : (
              <p className="rounded-md bg-signal/25 p-3 text-sm">{t("noMic")}</p>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-lg font-medium leading-snug" aria-live="polite">
                {listening && transcript ? `"${transcript}"` : t(msg.key, msg.vars)}
              </p>
              {supported && <Waveform active={listening} />}
            </div>
          </div>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) void toParserText(typed.trim()).then(handleText);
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
            <Button type="submit" variant="dark" className="shrink-0">
              {t("send")}
            </Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">{t("example")}</p>
        </section>

        {mode === "pay" && (
          <div id="action-card" className="scroll-mt-24">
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
          <div id="action-card" className="scroll-mt-24">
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

        {/* Ledger: one ruled strip, not a pile of cards */}
        <section className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card" aria-label={t("statThisMonth")}>
          <Ledger label={t("statThisMonth")} value={money(month.earned)} />
          <Ledger label={t("statDays")} value={String(sum.days)} />
          <Link href="/hisaab" className="group block p-4 hover:bg-muted/60">
            <span className="label-mono text-muted-foreground">{t("totalDue")}</span>
            <span className="font-display mt-1 flex items-center gap-1 text-2xl font-extrabold tabular-nums md:text-3xl">
              {money(totalOwed)}
              <Icon name="chevron" className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        </section>

        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="label-mono text-muted-foreground">{t("recent")}</h2>
            {entries.length > 0 && (
              <Link href="/kaam" className="text-sm font-semibold underline-offset-4 hover:underline">
                {t("seeAll")}
              </Link>
            )}
          </div>
          <EntryList entries={entries} limit={4} />
        </section>

        <section aria-labelledby="quick-title">
          <h2 id="quick-title" className="label-mono mb-2 text-muted-foreground">
            {t("quickTitle")}
          </h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            <QuickRow icon="dues" title={t("quickAsk")} sub={t("quickAskSub")} onClick={() => handleText("kitna baaki hai")} />
            <QuickRow icon="wallet" title={t("quickPaid")} sub={t("quickPaidSub")} href="/hisaab" />
            <QuickRow icon="complaint" title={t("makeComplaint")} sub={t("complaintTitle")} href="/hisaab" />
            <QuickRow icon="welfare" title={t("navWelfare")} sub={t("welfareSub")} href="/welfare" />
          </ul>
        </section>
      </div>
    </div>
  );
}

function Ledger({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-4">
      <span className="label-mono text-muted-foreground">{label}</span>
      <span className="font-display mt-1 block text-2xl font-extrabold tabular-nums md:text-3xl">{value}</span>
    </div>
  );
}

function QuickRow({ icon, title, sub, href, onClick }: { icon: IconName; title: string; sub: string; href?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted">
        <Icon name={icon} className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block truncate text-sm text-muted-foreground">{sub}</span>
      </span>
      <Icon name="chevron" className="size-4 text-muted-foreground" />
    </>
  );
  const cls = "flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40";
  return (
    <li>
      {href ? (
        <Link href={href} className={cls}>
          {inner}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={cls}>
          {inner}
        </button>
      )}
    </li>
  );
}
