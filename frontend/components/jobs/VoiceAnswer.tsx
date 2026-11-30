"use client";

// A single mic for a yes/no moment: the worker says "haan" to take a job, "nahi" to pass,
// or "kaam ho gaya" when finished. Buttons stay beside it for anyone who would rather tap.

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { createBestRecognizer, speak, type Recognizer } from "@/lib/speech";
import { cn } from "@/lib/utils";

// Same words in all app languages, so the worker never has to switch language to answer.
const YES = /(haan|han|haa|haanji|ha ji|yes|ok|okay|theek|thik|kar dunga|kar doonga|kar dungi|हाँ|हां|जी|ठीक|कर दूँगा|हो|होय|করব|হ্যাঁ|হাঁ|అవును|సరే|చేస్తా|ஆமா|ஆம்|சரி|செய்றேன்|હા|હાં|કરીશ|ಹೌದು|ಸರಿ|ಮಾಡ್ತೀನಿ|അതെ|ശരി|ചെയ്യാം)/i;
const NO = /(nahi|nahin|nahi chahiye|no|mat|नहीं|ना|नाही|না|కాదు|వద్దు|இல்லை|வேண்டாம்|ના|ಇಲ್ಲ|ಬೇಡ|ഇല്ല|വേണ്ട)/i;
const DONE = /(ho gaya|hogaya|kar diya|poora|pura|khatam|done|finished|हो गया|पूरा|कर दिया|झालं|झाले|হয়ে গেছে|শেষ|అయిపోయింది|పూర్తి|முடிஞ்சது|முடிந்தது|થઈ ગયું|પૂરું|ಆಯ್ತು|ಮುಗಿದಿದೆ|കഴിഞ്ഞു|തീർന്നു)/i;

export type Heard = "yes" | "no" | "done";

export function VoiceAnswer({ expect, prompt, onAnswer, disabled }: { expect: Heard[]; prompt: string; onAnswer: (a: Heard) => void; disabled?: boolean }) {
  const { t, speechLang } = useI18n();
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const rec = useRef<Recognizer | null>(null);
  const said = useRef("");
  const cb = useRef({ expect, onAnswer });
  cb.current = { expect, onAnswer };

  useEffect(() => {
    let cancelled = false;
    void createBestRecognizer(speechLang, "transcribe").then((r) => {
      if (cancelled || !r) return;
      r.onresult = (text) => {
        said.current = text;
        setHeard(text);
      };
      r.onend = () => {
        setListening(false);
        const s = said.current.trim();
        said.current = "";
        if (!s) return;
        const { expect: ex, onAnswer: on } = cb.current;
        // "Done" is checked first so "haan, ho gaya" counts as done.
        const a: Heard | null = ex.includes("done") && DONE.test(s) ? "done" : ex.includes("no") && NO.test(s) ? "no" : ex.includes("yes") && YES.test(s) ? "yes" : null;
        if (a) on(a);
        else void speak(t("didntCatch"), speechLang);
      };
      rec.current = r;
    });
    return () => {
      cancelled = true;
      rec.current?.stop();
    };
  }, [speechLang, t]);

  if (!rec.current && typeof window !== "undefined" && !("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) return null;

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        disabled={disabled}
        aria-pressed={listening}
        aria-label={listening ? t("micStopAria") : t("micStartAria")}
        onClick={() => {
          if (!rec.current) return;
          if (listening) return rec.current.stop();
          setHeard("");
          setListening(true);
          try {
            rec.current.start();
          } catch {
            /* already listening */
          }
        }}
        className={cn("orb grid size-14 shrink-0 place-items-center rounded-full disabled:opacity-50", listening && "animate-pulse")}
      >
        {listening ? <Square className="size-5 fill-current" aria-hidden /> : <Mic className="size-6" aria-hidden />}
      </button>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {heard ? `“${heard}”` : listening ? t("listening") : prompt}
      </p>
    </div>
  );
}
