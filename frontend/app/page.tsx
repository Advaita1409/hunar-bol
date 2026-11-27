"use client";

import { useEffect, useRef, useState } from "react";
import { MicButton } from "@/components/MicButton";
import { Waveform } from "@/components/Waveform";
import { ConfirmCard, draftToFields, type Fields } from "@/components/ConfirmCard";
import { EntryList } from "@/components/EntryList";
import { LanguagePicker } from "@/components/LanguagePicker";
import { createRecognizer, speak, type Recognizer } from "@/lib/speech";
import { parse, readAmount } from "@/lib/parse";
import { useI18n, type Key } from "@/lib/i18n";
import { applyPayment, loadEntries, owedByEmployer, saveEntries, type Entry } from "@/lib/store";

type Mode = "idle" | "listening" | "confirm";
type Vars = Record<string, string | number>;
type Msg = { key: Key; vars?: Vars };

const EMPTY_FIELDS: Fields = { employer: "", site: "", hours: "", amount: "" };

export default function Home() {
  const { t, money, lang } = useI18n();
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
    const text = tRef.current(key, vars);
    const locale = tRef.current(langRef.current === "hi" ? "speechLangHi" : "speechLangEn");
    speak(text, locale);
  }

  useEffect(() => {
    setEntries(loadEntries());
    // Recognition stays hi-IN because the parser expects Hinglish speech, whatever the screen language is.
    const rec = createRecognizer("hi-IN");
    if (!rec) {
      setSupported(false);
      return;
    }
    rec.onresult = (text) => {
      transcriptRef.current = text;
      setTranscript(text);
    };
    rec.onend = () => {
      setMode("idle");
      const said = transcriptRef.current.trim();
      transcriptRef.current = "";
      if (said) handleText(said);
      else setMsg({ key: "heardNoSpeech" });
    };
    recRef.current = rec;
    // handleText is stable enough for this prototype; it reads state through setters only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function commit(next: Entry[]) {
    setEntries(next);
    saveEntries(next);
  }

  function handleText(raw: string) {
    const d = parse(raw);
    setTranscript(raw);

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

    if (d.intent === "payment" && d.amount && d.employer) {
      const next = applyPayment(loadEntries(), d.employer, d.amount);
      commit(next);
      say("paymentRecorded", { employer: d.employer, amount: money(d.amount) });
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
      say("understood");
      return;
    }

    setMsg({ key: "unknownIntent" });
    speakKey("unknownIntentSpeech");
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
    commit([entry, ...entries]);
    setMode("idle");
    setFields(EMPTY_FIELDS);
    setTyped("");
    say("saved");
  }

  function toggleMic() {
    const rec = recRef.current;
    if (!rec) return;
    if (mode === "listening") {
      rec.stop();
      return;
    }
    transcriptRef.current = "";
    setTranscript("");
    setMode("listening");
    setMsg({ key: "listening" });
    rec.start();
  }

  const owed = owedByEmployer(entries);
  const totalOwed = owed.reduce((s, o) => s + o.owed, 0);

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink/55">{t("greeting")}</p>
          <h1 className="text-2xl font-bold tracking-tight">{t("appName")}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-ink/60 ring-1 ring-black/5">{t("badge")}</span>
          <LanguagePicker />
        </div>
      </header>

      <section className="mt-6 overflow-hidden rounded-[28px] bg-ink p-6 text-white shadow-[0_30px_70px_-30px_rgba(20,18,26,0.6)]">
        <p className="text-sm text-white/60">{t("totalDue")}</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{money(totalOwed)}</p>
        <p className="mt-2 text-sm text-white/60">{owed.length ? t("fromEmployers", { n: owed.length }) : t("noneDue")}</p>
      </section>

      <section className="mt-8 flex flex-col items-center gap-4">
        {supported ? (
          <>
            <MicButton listening={mode === "listening"} onPress={toggleMic} startLabel={t("micStartAria")} stopLabel={t("micStopAria")} />
            <Waveform active={mode === "listening"} />
          </>
        ) : (
          <p className="rounded-2xl bg-amber-50 p-4 text-center text-sm text-amber-900">{t("noMic")}</p>
        )}
        <p className="min-h-[3rem] text-center text-lg font-medium" aria-live="polite">
          {mode === "listening" && transcript ? `"${transcript}"` : t(msg.key, msg.vars)}
        </p>
        <p className="text-center text-xs text-ink/50">{t("example")}</p>
      </section>

      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) handleText(typed.trim());
          setTyped("");
        }}
      >
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={t("typeHere")}
          aria-label={t("typeAria")}
          className="h-14 flex-1 rounded-2xl border border-ink/10 bg-white px-4 text-base outline-none focus:border-saffron focus:ring-4 focus:ring-saffron/20"
        />
        <button className="h-14 rounded-2xl bg-ink px-5 font-semibold text-white transition active:scale-95">{t("send")}</button>
      </form>

      {mode === "confirm" && (
        <div className="mt-6">
          <ConfirmCard
            fields={fields}
            unsure={unsure}
            onChange={setFields}
            onConfirm={save}
            onCancel={() => {
              setMode("idle");
              say("cancelled");
            }}
          />
        </div>
      )}

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink/50">{t("recent")}</h2>
        <EntryList entries={entries} />
      </section>
    </>
  );
}
