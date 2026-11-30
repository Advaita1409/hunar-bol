"use client";

// The seeker's main task, done by speaking: describe the job, answer the one question Saathi asks
// for anything missing (trade, area, when), hear it read back, say "haan" to post.
// Every field stays editable by touch, and typing works where the microphone does not.

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Send, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/kit";
import { api, TRADES } from "@/lib/auth";
import { PENDING_JOB_KEY } from "@/components/assistant/Assistant";
import { useI18n, type Key } from "@/lib/i18n";
import { createBestRecognizer, speak, stopSpeaking, type Recognizer } from "@/lib/speech";
import { cn } from "@/lib/utils";
import type { Job, Match } from "./shared";

type Fields = { trade: string | null; area: string | null; when: string | null; part_of_day?: string | null; budget: number | null };
type Understood = { fields: Fields & { missing: string[]; title: string }; question: string; complete: boolean; engine: string };

const EMPTY: Fields = { trade: null, area: null, when: null, budget: null };
// "yes" / "no" in every app language (Hindi, Hinglish, English, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam).
const YES = /^(haan|han|ha|haanji|yes|yup|ok|okay|theek|thik|post|हाँ|हां|जी|ठीक|हो|होय|হ্যাঁ|হাঁ|ঠিক|అవును|సరే|ஆமா|ஆம்|சரி|હા|હાં|ಹೌದು|ಸರಿ|അതെ|ശരി)/i;
const NO = /^(nahi|nahin|no|na|नहीं|ना|नाही|না|కాదు|వద్దు|இல்லை|வேண்டாம்|ના|ಇಲ್ಲ|ಬೇಡ|ഇല്ല|വേണ്ട)/i;
const WHEN: { id: string; key: Key; days: number }[] = [
  { id: "today", key: "whenToday", days: 0 },
  { id: "tomorrow", key: "whenTomorrow", days: 1 },
  { id: "day_after", key: "whenDayAfter", days: 2 },
];

function isoIn(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function VoiceJobComposer({ onPosted }: { onPosted: (job: Job & { matches: Match[] }) => void }) {
  const { t, lang, speechLang, money } = useI18n();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [question, setQuestion] = useState("");
  const [complete, setComplete] = useState(false);
  const [heard, setHeard] = useState<string[]>([]);
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");
  const [noMic, setNoMic] = useState(false);
  const rec = useRef<Recognizer | null>(null);
  const said = useRef("");
  const state = useRef({ fields, complete, heard });
  state.current = { fields, complete, heard };
  const aiLang = lang; // the AI understands and asks back in the person's own language

  const post = useCallback(async () => {
    const f = state.current.fields;
    if (!f.trade) return;
    setBusy(true);
    try {
      const w = WHEN.find((x) => x.id === f.when);
      const job = await api<Job & { matches: Match[] }>("/api/jobs", {
        method: "POST",
        json: { trade: f.trade, area: f.area ?? "", budget: f.budget ?? 0, scheduled_for: w ? isoIn(w.days) : "", title: "", transcript: state.current.heard.join(" · ").slice(0, 1000) },
      });
      const msg = t("jobPosted", { n: job.matches.length });
      toast.success(msg);
      void speak(msg, speechLang);
      setFields(EMPTY);
      setHeard([]);
      setQuestion("");
      setComplete(false);
      onPosted(job);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("apiOffline"));
    } finally {
      setBusy(false);
    }
  }, [onPosted, speechLang, t]);

  const understand = useCallback(
    async (text: string) => {
      const { fields: f, complete: done } = state.current;
      if (done && YES.test(text.trim())) return post();
      if (done && NO.test(text.trim())) {
        setComplete(false);
        setQuestion(t("postJobBody"));
        return;
      }
      setHeard((h) => [...h, text]);
      setBusy(true);
      try {
        const r = await api<Understood>("/api/ai/understand", { method: "POST", json: { text, lang: aiLang, context: f }, signal: AbortSignal.timeout(20_000) });
        const nf: Fields = { trade: r.fields.trade, area: r.fields.area, when: r.fields.when, part_of_day: r.fields.part_of_day, budget: r.fields.budget };
        setFields(nf);
        setComplete(r.complete);
        setQuestion(r.question);
        await speak(r.question, speechLang);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : t("apiOffline"));
      } finally {
        setBusy(false);
      }
    },
    [aiLang, post, speechLang, t],
  );
  const understandRef = useRef(understand);
  understandRef.current = understand;

  // A job spoken to Saathi on any screen lands here.
  useEffect(() => {
    const take = () => {
      const text = window.sessionStorage.getItem(PENDING_JOB_KEY);
      if (!text) return;
      window.sessionStorage.removeItem(PENDING_JOB_KEY);
      void understandRef.current(text);
    };
    take();
    window.addEventListener("hunarbol:job", take);
    return () => window.removeEventListener("hunarbol:job", take);
  }, []);

  useEffect(() => {
    let cancelled = false;
    rec.current?.stop();
    void createBestRecognizer(speechLang, "transcribe").then((r) => {
      if (cancelled) return;
      if (!r) return setNoMic(true);
      r.onresult = (text) => {
        said.current = text;
        setInterim(text);
      };
      r.onerror = (reason) => (reason === "not-allowed" || reason === "service-not-allowed") && setNoMic(true);
      r.onend = () => {
        setListening(false);
        const s = said.current.trim();
        said.current = "";
        setInterim("");
        if (s) void understandRef.current(s);
      };
      rec.current = r;
    });
    return () => {
      cancelled = true;
      rec.current?.stop();
    };
  }, [speechLang]);

  function toggleMic() {
    if (!rec.current) return setNoMic(true);
    if (listening) return rec.current.stop();
    stopSpeaking();
    said.current = "";
    setListening(true);
    try {
      rec.current.start();
    } catch {
      /* already started */
    }
  }

  const set = (patch: Partial<Fields>) => {
    const nf = { ...fields, ...patch };
    setFields(nf);
    setComplete(Boolean(nf.trade && nf.area && nf.when));
  };

  const hasAny = Boolean(fields.trade || fields.area || fields.when || fields.budget || heard.length);

  return (
    <section className="surface-3d-dark overflow-hidden rounded-3xl bg-foreground text-background">
      <div className="grid gap-6 p-5 md:grid-cols-[auto_1fr] md:items-center md:p-8">
        <button
          type="button"
          onClick={toggleMic}
          disabled={busy || noMic}
          aria-pressed={listening}
          aria-label={listening ? t("micStopAria") : t("micStartAria")}
          className={cn("orb mx-auto grid size-28 place-items-center rounded-full disabled:opacity-50 md:size-36", listening && "animate-pulse")}
        >
          {listening ? <Square className="size-9 fill-current" aria-hidden /> : <Mic className="size-12" aria-hidden />}
        </button>
        <div className="min-w-0">
          <p className="label-mono text-saffron">{listening ? t("listening") : t("tapToSpeak")}</p>
          <h2 className="font-display mt-1 text-3xl font-extrabold leading-tight md:text-4xl">{t("postJobTitle")}</h2>
          <p className="mt-2 text-background/70" aria-live="polite">
            {interim || question || t("postJobBody")}
          </p>
          {!hasAny && !interim && <p className="mt-2 text-sm italic text-background/50">{t("postJobExample")}</p>}
          {noMic && <p className="mt-2 rounded-md bg-signal/30 p-2 text-sm">{t("noMic")}</p>}
        </div>
      </div>

      <form
        className="flex gap-2 border-t border-background/10 px-5 py-3 md:px-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) void understand(typed.trim());
          setTyped("");
        }}
      >
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={t("orType")}
          aria-label={t("orType")}
          className="h-11 min-w-0 flex-1 rounded-lg border border-background/20 bg-background/5 px-3 text-base text-background placeholder:text-background/40 outline-none focus-visible:ring-2 focus-visible:ring-saffron"
        />
        <button type="submit" aria-label={t("send")} className="grid size-11 place-items-center rounded-lg bg-saffron text-foreground">
          <Send className="size-4" aria-hidden />
        </button>
      </form>

      {hasAny && (
        <div className="grid gap-4 bg-card p-5 text-card-foreground md:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="label-mono text-muted-foreground">{t("jobTrade")}</span>
              <select
                value={fields.trade ?? ""}
                onChange={(e) => set({ trade: e.target.value || null })}
                className={cn("h-12 rounded-xl border bg-background px-3 text-base", !fields.trade && "border-saffron-deep")}
              >
                <option value="">{t("chooseTrade")}</option>
                {TRADES.map((tr) => (
                  <option key={tr} value={tr}>
                    {t(`trade_${tr}` as Key)}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5">
              <span className="label-mono text-muted-foreground">{t("jobArea")}</span>
              <input
                value={fields.area ?? ""}
                onChange={(e) => set({ area: e.target.value || null })}
                className={cn("h-12 rounded-xl border bg-background px-3 text-base", !fields.area && "border-saffron-deep")}
              />
            </label>
            <div className="grid gap-1.5">
              <span className="label-mono text-muted-foreground">{t("jobWhen")}</span>
              <div className="flex gap-1.5" role="radiogroup" aria-label={t("jobWhen")}>
                {WHEN.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    role="radio"
                    aria-checked={fields.when === w.id}
                    onClick={() => set({ when: w.id })}
                    className={cn("h-12 flex-1 rounded-xl border text-sm font-semibold", fields.when === w.id ? "border-foreground bg-foreground text-background" : "bg-background", !fields.when && "border-saffron-deep")}
                  >
                    {t(w.key)}
                  </button>
                ))}
              </div>
            </div>
            <label className="grid gap-1.5">
              <span className="label-mono text-muted-foreground">{t("jobBudget")}</span>
              <input
                inputMode="numeric"
                value={fields.budget ?? ""}
                placeholder={money(500)}
                onChange={(e) => set({ budget: Number(e.target.value.replace(/\D/g, "")) || null })}
                className="h-12 rounded-xl border bg-background px-3 text-base"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon="check" onClick={() => void post()} disabled={busy || !fields.trade}>
              {t("confirmPost")}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setFields(EMPTY);
                setHeard([]);
                setQuestion("");
                setComplete(false);
              }}
            >
              {t("startOver")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
