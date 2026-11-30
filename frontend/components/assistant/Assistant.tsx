"use client";

// "Saathi", the voice assistant. It opens from the talk key on any screen, listens with the
// browser's speech recognition, answers with the browser's voice (male or female), and can keep
// listening hands-free. Logging work or payments is handed to Home, which shows the confirm card.

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Send, Square } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { AvatarSilhouette } from "@/components/avatar/AvatarStage";
import { getBrain } from "@/lib/assistant/brain";
import { getProfession } from "@/lib/avatar/professions";
import { useActiveAvatar } from "@/lib/avatar/useAvatar";
import { api, useAuth } from "@/lib/auth";
import { useI18n, type Key } from "@/lib/i18n";
import { usePrefs } from "@/lib/prefs";
import { createBestRecognizer, speak, stopSpeaking, type Recognizer } from "@/lib/speech";
import { cn } from "@/lib/utils";

type Msg = { from: "me" | "saathi"; text: string };
type Phase = "idle" | "listening" | "thinking" | "speaking";

export const PENDING_COMMAND_KEY = "hunarbol.pendingCommand";
export const PENDING_JOB_KEY = "hunarbol.pendingJob";

export function Assistant() {
  const { t, money, speechLang, lang } = useI18n();
  const { prefs, setPref } = usePrefs();
  const { avatar } = useActiveAvatar();
  const { state: authState, role } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [interim, setInterim] = useState("");
  const [typed, setTyped] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [noMic, setNoMic] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const recRef = useRef<Recognizer | null>(null);
  const heardRef = useRef("");
  const openRef = useRef(open);
  openRef.current = open;
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setDesktop(mq.matches);
    const on = () => setDesktop(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, interim]);

  const listen = useCallback(() => {
    const rec = recRef.current;
    if (!rec) {
      setNoMic(true);
      return;
    }
    stopSpeaking();
    heardRef.current = "";
    setInterim("");
    setPhase("listening");
    try {
      rec.start();
    } catch {
      /* already listening */
    }
  }, []);

  const respond = useCallback(
    async (text: string) => {
      setMsgs((m) => [...m, { from: "me", text }]);
      setPhase("thinking");
      // The on-phone brain reads Hinglish/English. Speech in any other script (Tamil, Bengali,
      // Devanagari…) is rewritten by the server's AI first; replies still come in the chosen language.
      let said = text;
      if (/[^\u0000-\u024F]/.test(text)) {
        try {
          said = (await api<{ text: string }>("/api/ai/normalize", { method: "POST", json: { text, lang }, signal: AbortSignal.timeout(15_000) })).text || text;
        } catch {
          /* keep the original text */
        }
      }
      const reply = await getBrain().reply(said, {
        t,
        money,
        avatarName: avatar?.name ?? "",
        profession: avatar ? t(getProfession(avatar.profession).label as Key) : "",
        role: authState === "signed-in" ? role : undefined,
      });
      setMsgs((m) => [...m, { from: "saathi", text: reply.text }]);
      if (reply.command) window.sessionStorage.setItem(PENDING_COMMAND_KEY, reply.command);
      if (reply.job && said !== text) reply.job = text; // the job composer understands the original language itself
      if (reply.job) {
        window.sessionStorage.setItem(PENDING_JOB_KEY, reply.job);
        window.dispatchEvent(new Event("hunarbol:job"));
      }
      if (reply.navigate && reply.navigate !== pathname) router.push(reply.navigate);
      else if (reply.command) window.dispatchEvent(new Event("hunarbol:command"));
      if (reply.command || reply.navigate || reply.job) setOpen(false);
      setPhase("speaking");
      if (prefs.speakBack) await speak(reply.text, speechLang);
      setPhase("idle");
      // Hands-free: listen again unless the worker said stop or the panel was closed.
      if (prefs.handsFree && !reply.stop && openRef.current && !reply.navigate) listen();
    },
    [t, money, avatar, authState, role, pathname, router, prefs.speakBack, prefs.handsFree, speechLang, lang, listen],
  );

  const respondRef = useRef(respond);
  respondRef.current = respond;

  // Speech recogniser, created once.
  useEffect(() => {
    let cancelled = false;
    // Listen in the chosen language; Hindi/Hinglish come back in Latin letters for the on-phone parser.
    void createBestRecognizer(speechLang, lang === "hi" || lang === "hinglish" ? "translit" : "transcribe").then((rec) => {
      if (cancelled) return;
      if (!rec) return setNoMic(true);
      rec.onresult = (text) => {
        heardRef.current = text;
        setInterim(text);
      };
      rec.onerror = (reason) => {
        if (reason === "not-allowed" || reason === "service-not-allowed") setNoMic(true);
      };
      rec.onend = () => {
        const said = heardRef.current.trim();
        heardRef.current = "";
        setInterim("");
        if (said) void respondRef.current(said);
        else setPhase("idle");
      };
      recRef.current = rec;
    });
    return () => {
      cancelled = true;
      recRef.current?.stop();
    };
  }, [speechLang, lang]); // a new language means a new recogniser

  // The talk key (phone bottom bar, header button) opens the panel and starts listening.
  useEffect(() => {
    const talk = () => {
      setOpen(true);
      if (msgs.length === 0) setMsgs([{ from: "saathi", text: t("assistGreeting", { name: avatar?.name ?? "" }).replace(" !", "!") }]);
      listen();
    };
    window.addEventListener("hunarbol:talk", talk);
    return () => window.removeEventListener("hunarbol:talk", talk);
  }, [listen, msgs.length, t, avatar?.name]);

  function close(o: boolean) {
    setOpen(o);
    if (!o) {
      recRef.current?.stop();
      stopSpeaking();
      setPhase("idle");
    }
  }

  const suggestions: Key[] = ["assistSuggest1", "assistSuggest2", "assistSuggest3"];
  const status = phase === "listening" ? t("assistListening") : phase === "thinking" ? t("assistThinking") : phase === "speaking" ? t("assistSpeaking") : "";

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent side={desktop ? "right" : "bottom"} className={cn("gap-0 p-0", desktop ? "w-full sm:max-w-md" : "max-h-[85dvh] rounded-t-xl")}>
        <SheetHeader className="flex-row items-center gap-3 border-b border-border p-4">
          <span className="studio grid size-11 shrink-0 place-items-center overflow-hidden rounded-md">
            {avatar ? <AvatarSilhouette a={avatar} className="h-9" /> : <Mic className="size-5 text-saffron" />}
          </span>
          <div className="min-w-0 flex-1 text-left">
            <SheetTitle className="font-display text-xl font-extrabold">{t("assistName")}</SheetTitle>
            <SheetDescription className="label-mono" aria-live="polite">
              {status || t("assistTitle")}
            </SheetDescription>
          </div>
        </SheetHeader>

        {/* Voice and hands-free settings, right where they are used */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex rounded-md border border-border p-0.5" role="radiogroup" aria-label={t("assistVoice")}>
            {(["female", "male"] as const).map((g) => (
              <button
                key={g}
                type="button"
                role="radio"
                aria-checked={prefs.voiceGender === g}
                onClick={() => {
                  setPref("voiceGender", g);
                  void speak(t(g === "female" ? "voiceFemaleSample" : "voiceMaleSample"), speechLang);
                }}
                className={cn("h-8 rounded px-3 text-sm font-medium", prefs.voiceGender === g ? "bg-foreground text-background" : "text-muted-foreground")}
              >
                {t(g === "female" ? "voiceFemale" : "voiceMale")}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Switch id="hands-free" checked={prefs.handsFree} onCheckedChange={(v) => setPref("handsFree", v)} />
            <Label htmlFor="hands-free" className="text-sm font-medium">
              {t("assistHandsFree")}
            </Label>
          </div>
        </div>

        <div ref={list} className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          {msgs.map((m, i) => (
            <p
              key={i}
              className={cn(
                "max-w-[85%] rounded-lg px-3 py-2 text-[15px] leading-snug",
                m.from === "me" ? "ml-auto bg-foreground text-background" : "border border-border bg-card",
              )}
            >
              {m.text}
            </p>
          ))}
          {interim && <p className="ml-auto max-w-[85%] rounded-lg border border-dashed border-foreground/40 px-3 py-2 text-[15px] text-muted-foreground">{interim}</p>}
          {msgs.length <= 1 && (
            <div className="pt-2">
              <p className="label-mono mb-2 text-muted-foreground">{t("assistTry")}</p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((k) => (
                  <button key={k} type="button" onClick={() => void respond(t(k))} className="h-9 rounded-md border border-border px-3 text-sm hover:border-foreground/40">
                    {t(k)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {noMic && <p className="rounded-md bg-signal/25 p-3 text-sm">{t("assistNoMic")}</p>}
        </div>

        <div className="flex items-center gap-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => (phase === "listening" ? recRef.current?.stop() : listen())}
            disabled={noMic}
            aria-label={phase === "listening" ? t("micStopAria") : t("micStartAria")}
            aria-pressed={phase === "listening"}
            className={cn("orb grid size-12 shrink-0 place-items-center rounded-full disabled:opacity-40", phase === "listening" && "animate-pulse")}
          >
            {phase === "listening" ? <Square className="size-4 fill-current" aria-hidden /> : <Mic className="size-5" aria-hidden />}
          </button>
          <form
            className="flex min-w-0 flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) void respond(typed.trim());
              setTyped("");
            }}
          >
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={t("assistTypeHere")}
              aria-label={t("assistTypeHere")}
              className="h-12 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            />
            <button type="submit" aria-label={t("send")} className="grid size-12 shrink-0 place-items-center rounded-md bg-foreground text-background">
              <Send className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
