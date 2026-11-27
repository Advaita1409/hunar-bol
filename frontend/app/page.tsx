"use client";

import { useEffect, useRef, useState } from "react";
import { MicButton } from "@/components/MicButton";
import { Waveform } from "@/components/Waveform";
import { ConfirmCard, draftToFields, type Fields } from "@/components/ConfirmCard";
import { EntryList } from "@/components/EntryList";
import { createRecognizer, speak, type Recognizer } from "@/lib/speech";
import { parse, readAmount } from "@/lib/parse";
import { applyPayment, loadEntries, owedByEmployer, saveEntries, type Entry } from "@/lib/store";

type Mode = "idle" | "listening" | "confirm";

const EMPTY_FIELDS: Fields = { employer: "", site: "", hours: "", amount: "" };

export default function Home() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [mode, setMode] = useState<Mode>("idle");
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  const [unsure, setUnsure] = useState<(keyof Fields)[]>([]);
  const [message, setMessage] = useState("Bolne ke liye mic dabayein, ya neeche likhein.");
  const [supported, setSupported] = useState(true);
  const recRef = useRef<Recognizer | null>(null);
  const transcriptRef = useRef("");

  useEffect(() => {
    setEntries(loadEntries());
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
      else setMessage("Awaaz saaf nahi aayi, dobara bolein ya neeche likhein.");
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
      const line = total > 0
        ? `${d.employer ? d.employer + " ka" : "Kul"} ₹${total.toLocaleString("en-IN")} baaki hai.`
        : "Koi baaki nahi hai.";
      setMessage(line);
      speak(line);
      return;
    }

    if (d.intent === "payment" && d.amount && d.employer) {
      const next = applyPayment(loadEntries(), d.employer, d.amount);
      commit(next);
      const line = `${d.employer} ko ₹${d.amount.toLocaleString("en-IN")} ka bhugtan record ho gaya.`;
      setMessage(line);
      speak(line);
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
      setMessage("Maine ye samjha hai. Check karke save karein.");
      speak("Maine ye samjha hai. Check karke save karein.");
      return;
    }

    setMessage("Samajh nahi aaya. Dobara bolein, jaise: Aaj Dwarka site pe aath ghante kaam kiya, aath sau rupaye, Sharma ji.");
    speak("Samajh nahi aaya. Dobara bolein.");
  }

  function save() {
    const amount = readAmount(fields.amount.split(" ")) ?? Number(fields.amount);
    const hours = fields.hours ? Number(fields.hours) : null;
    if (!fields.employer.trim() || !amount || amount <= 0) {
      setMessage("Thekedaar ka naam aur rupaye zaroori hain.");
      return;
    }
    if (hours !== null && (Number.isNaN(hours) || hours < 0 || hours > 24)) {
      setMessage("Ghante 0 se 24 ke beech hone chahiye.");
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
    setMessage("Save ho gaya.");
    speak("Save ho gaya.");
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
    setMessage("Sun raha hoon...");
    rec.start();
  }

  const owed = owedByEmployer(entries);
  const totalOwed = owed.reduce((s, o) => s + o.owed, 0);

  return (
    <>
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-ink/55">Namaste</p>
          <h1 className="text-2xl font-bold tracking-tight">Hunar Bol</h1>
        </div>
        <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-ink/60 ring-1 ring-black/5">Prototype</span>
      </header>

      <section className="mt-6 overflow-hidden rounded-[28px] bg-ink p-6 text-white shadow-[0_30px_70px_-30px_rgba(20,18,26,0.6)]">
        <p className="text-sm text-white/60">Kul baaki</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">₹{totalOwed.toLocaleString("en-IN")}</p>
        <p className="mt-2 text-sm text-white/60">{owed.length ? `${owed.length} thekedaar se` : "Abhi koi baaki nahi"}</p>
      </section>

      <section className="mt-8 flex flex-col items-center gap-4">
        {supported ? (
          <>
            <MicButton listening={mode === "listening"} onPress={toggleMic} />
            <Waveform active={mode === "listening"} />
          </>
        ) : (
          <p className="rounded-2xl bg-amber-50 p-4 text-center text-sm text-amber-900">
            Is browser mein awaaz nahi chalti. Chrome mein kholein, ya neeche likhein.
          </p>
        )}
        <p className="min-h-[3rem] text-center text-lg font-medium" aria-live="polite">
          {mode === "listening" && transcript ? `"${transcript}"` : message}
        </p>
        <p className="text-center text-xs text-ink/50">
          Udaharan: "Aaj Dwarka site pe aath ghante kaam kiya, aath sau rupaye, Sharma ji."
        </p>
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
          placeholder="Yahan likhein"
          aria-label="Likhkar bataein"
          className="h-14 flex-1 rounded-2xl border border-ink/10 bg-white px-4 text-base outline-none focus:border-saffron focus:ring-4 focus:ring-saffron/20"
        />
        <button className="h-14 rounded-2xl bg-ink px-5 font-semibold text-white transition active:scale-95">Bhejein</button>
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
              setMessage("Theek hai. Dobara bolein.");
            }}
          />
        </div>
      )}

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink/50">Haal ke kaam</h2>
        <EntryList entries={entries} />
      </section>
    </>
  );
}
