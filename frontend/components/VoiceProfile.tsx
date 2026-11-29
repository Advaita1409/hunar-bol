"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Badge, Button, Card, INPUT } from "@/components/kit";
import { Input } from "@/components/ui/input";
import { createBestRecognizer, speak, type Recognizer } from "@/lib/speech";
import { parseProfile, profileReadback, type ProfileDraft } from "@/lib/parseProfile";
import type { Profile } from "@/lib/profile";
import { useI18n, type Key } from "@/lib/i18n";
import { usePrefs } from "@/lib/prefs";

const LABELS: Record<keyof Profile, Key> = {
  name: "profileName",
  phone: "profilePhone",
  city: "profileCity",
  skills: "profileSkills",
  experience: "profileExperience",
  dailyRate: "profileRate",
  langs: "profileLangs",
};

/**
 * "Speak your profile": the worker says who they are once, the app shows and reads back what it
 * understood, and only fills the form after a yes. Fields it is unsure of are marked "check again".
 */
export function VoiceProfile({ onAccept }: { onAccept: (fields: Partial<Profile>) => void }) {
  const { t, speechLang } = useI18n();
  const { prefs } = usePrefs();
  const recRef = useRef<Recognizer | null>(null);
  const heardRef = useRef("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [note, setNote] = useState<Key | null>(null);
  const [available, setAvailable] = useState(true);

  function understand(text: string) {
    const d = parseProfile(text);
    setHeard(text);
    if (!Object.keys(d.fields).length) {
      setDraft(null);
      setNote("profileNothingHeard");
      return;
    }
    setNote(null);
    setDraft(d);
    if (prefs.speakBack) void speak(`${t("profileReadbackPrefix")} ${profileReadback(d.fields)}. ${t("confirmTitle")}`, speechLang);
  }

  const understandRef = useRef(understand);
  understandRef.current = understand;

  useEffect(() => {
    let cancelled = false;
    void createBestRecognizer("hi-IN", "translit").then((rec) => {
      if (cancelled) return;
      if (!rec) return setAvailable(false);
      rec.onresult = (text) => {
        heardRef.current = text;
        setHeard(text);
      };
      rec.onbusy = setBusy;
      rec.onerror = (r) => setNote(r === "not-allowed" || r === "service-not-allowed" ? "micBlocked" : "voiceNetError");
      rec.onend = () => {
        setListening(false);
        const said = heardRef.current.trim();
        heardRef.current = "";
        if (said) understandRef.current(said);
      };
      recRef.current = rec;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function toggle() {
    const rec = recRef.current;
    if (!rec) return;
    if (listening) return rec.stop();
    setDraft(null);
    setNote(null);
    setHeard("");
    heardRef.current = "";
    setListening(true);
    rec.start();
  }

  const entries = draft ? (Object.entries(draft.fields) as [keyof Profile, string][]) : [];

  return (
    <Card className="border-primary/20">
      <div className="flex items-start gap-4">
        {available && (
          <button
            type="button"
            onClick={toggle}
            disabled={busy}
            aria-label={listening ? t("micStopAria") : t("micStartAria")}
            aria-pressed={listening}
            className={`orb grid size-16 shrink-0 place-items-center rounded-full text-white disabled:opacity-50 ${listening ? "animate-pulse" : ""}`}
          >
            {listening ? <Square className="size-6 fill-white" aria-hidden /> : <Mic className="size-7" aria-hidden />}
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{t("profileVoiceTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("profileVoiceSub")}</p>
          <p className="mt-2 text-xs text-muted-foreground">{t("profileVoiceExample")}</p>
        </div>
      </div>

      <p className="mt-4 min-h-6 text-sm font-medium" aria-live="polite">
        {busy ? t("transcribing") : listening ? (heard ? `"${heard}"` : t("listening")) : note ? t(note) : heard ? `"${heard}"` : ""}
      </p>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) understand(typed.trim());
        }}
      >
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t("profileTypeInstead")} aria-label={t("profileTypeInstead")} className={`${INPUT} min-w-0 flex-1`} />
        <Button type="submit" variant="ghost" className="shrink-0">
          {t("send")}
        </Button>
      </form>

      {draft && (
        <div className="animate-rise mt-5 rounded-2xl border border-primary/25 bg-secondary/40 p-4">
          <p className="text-sm font-semibold text-primary">{t("profileHeard")}</p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            {entries.map(([k, v]) => (
              <div key={k} className="rounded-xl bg-card p-3">
                <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  {t(LABELS[k])}
                  {(draft.confidence[k] ?? 0) < 0.7 && <Badge>{t("checkAgain")}</Badge>}
                </dt>
                <dd className="mt-0.5 font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button variant="ghost" icon="mic" onClick={toggle} disabled={!available || busy}>
              {t("profileTryAgain")}
            </Button>
            <Button
              variant="success"
              icon="check"
              onClick={() => {
                onAccept(draft.fields);
                setDraft(null);
                setHeard("");
                setTyped("");
              }}
            >
              {t("profileUseThis")}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
