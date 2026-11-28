"use client";

// First run: the worker builds their character before anything else. Language, trade, look and
// name, with the avatar changing live beside every choice. Ends with the avatar saved as "me".

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AvatarStage } from "@/components/avatar/AvatarStage";
import { Options, Swatches } from "@/components/avatar/controls";
import { ChoiceGrid } from "@/components/kit";
import { HAIR_STYLES, SKIN_TONES } from "@/lib/avatar/options";
import { getProfession, listProfessions } from "@/lib/avatar/professions";
import { changeProfession, loadActiveAvatar, newAvatar, saveAvatar } from "@/lib/avatar/store";
import type { AvatarConfig } from "@/lib/avatar/types";
import { LANGS, useI18n, type Key } from "@/lib/i18n";
import { usePrefs } from "@/lib/prefs";
import { loadProfile, saveProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";

const STEPS = ["lang", "trade", "look", "name", "done"] as const;

export default function WelcomePage() {
  const { t, lang, setLang } = useI18n();
  const { setPref } = usePrefs();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [a, setA] = useState<AvatarConfig | null>(null);
  const capture = useRef<(() => string | null) | null>(null);
  const tk = (k: string) => t(k as Key);

  useEffect(() => setA(loadActiveAvatar() ?? { ...newAvatar("construction"), pose: "wave", expression: "grin" }), []);
  if (!a) return null;

  const id = STEPS[step];
  const last = step === STEPS.length - 1;

  function finish() {
    if (!a) return;
    const saved = saveAvatar({ ...a, name: a.name.trim(), pose: a.pose === "wave" ? "hold" : a.pose, thumbnail: capture.current?.() ?? a.thumbnail });
    const p = loadProfile();
    if (!p.name && saved.name) saveProfile({ ...p, name: saved.name, skills: p.skills || getProfession(saved.profession).english });
    setPref("onboarded", true);
    router.push("/");
  }

  const title: Record<(typeof STEPS)[number], Key> = { lang: "welcome1Title", trade: "obTradeTitle", look: "obLookTitle", name: "obNameTitle", done: "obDoneTitle" };
  const body: Record<(typeof STEPS)[number], Key> = { lang: "welcome1Body", trade: "obTradeBody", look: "obLookBody", name: "obNameBody", done: "obDoneBody" };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-stretch">
      {/* Live character */}
      <section className="studio relative order-1 h-[38vh] min-h-[260px] overflow-hidden rounded-xl border border-border lg:order-2 lg:h-[72vh]" aria-label={t("navAvatar")}>
        <AvatarStage avatar={a} angle="front" framing="portrait" capture={capture} label={`${a.name || ""} ${tk(getProfession(a.profession).label)}`} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-4">
          <span className="font-display text-2xl font-extrabold">{a.name || " "}</span>
          <span className="label-mono text-leaf">{tk(getProfession(a.profession).label)}</span>
        </div>
      </section>

      <section className="order-2 flex flex-col lg:order-1 lg:py-6">
        <ol className="flex gap-1.5" aria-label={t("stepOf", { n: step + 1, total: STEPS.length })}>
          {STEPS.map((s, i) => (
            <li key={s} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-foreground" : "bg-border")} />
          ))}
        </ol>
        <p className="label-mono mt-4 text-muted-foreground">{t("stepOf", { n: step + 1, total: STEPS.length })}</p>
        <h1 className="font-display mt-1 text-4xl font-extrabold leading-[1.05] tracking-tight md:text-5xl">
          {t(title[id], { name: a.name || "" }).replace(" !", "!")}
        </h1>
        <p className="mt-3 max-w-md text-lg text-muted-foreground">{t(body[id])}</p>

        <div className="mt-6 flex-1">
          {id === "lang" && <ChoiceGrid options={LANGS.map((l) => ({ value: l.code, label: l.label, sub: l.english }))} value={lang} onChange={setLang} />}

          {id === "trade" && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {listProfessions().map((p) => {
                const on = p.id === a.profession;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setA(changeProfession(a, p.id))}
                    className={cn(
                      "flex min-h-16 flex-col items-start justify-between gap-2 rounded-md border p-3 text-left transition-colors",
                      on ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/40",
                    )}
                  >
                    <span className="size-3 rounded-sm" style={{ backgroundColor: p.swatch }} aria-hidden />
                    <span className="font-display text-base font-bold leading-tight">{tk(p.label)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {id === "look" && (
            <div className="space-y-5">
              <div>
                <p className="label-mono mb-2 text-muted-foreground">{t("avSkin")}</p>
                <Swatches colors={SKIN_TONES} value={a.skin} onChange={(skin) => setA({ ...a, skin })} label={t("avSkin")} />
              </div>
              <div>
                <p className="label-mono mb-2 text-muted-foreground">{t("avHair")}</p>
                <Options options={HAIR_STYLES} value={a.hair.style} onChange={(style) => setA({ ...a, hair: { ...a.hair, style } })} label={t("avHair")} render={(v) => tk(`hair_${v}`)} />
              </div>
              <p className="text-sm text-muted-foreground">{t("obMoreLater")}</p>
            </div>
          )}

          {id === "name" && (
            <div>
              <label htmlFor="ob-name" className="label-mono text-muted-foreground">
                {t("avName")}
              </label>
              <input
                id="ob-name"
                autoFocus
                value={a.name}
                onChange={(e) => setA({ ...a, name: e.target.value.slice(0, 40) })}
                placeholder={t("avNamePh")}
                className="font-display mt-1 h-16 w-full rounded-md border border-input bg-card px-4 text-2xl font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
              />
            </div>
          )}
        </div>

        <div className="mt-8 flex items-center gap-3">
          {step > 0 ? (
            <button type="button" onClick={() => setStep(step - 1)} className="flex h-12 items-center gap-2 rounded-md border border-border px-4 font-semibold">
              <ArrowLeft className="size-4" aria-hidden />
              {t("back")}
            </button>
          ) : (
            <button type="button" onClick={finish} className="h-12 rounded-md px-4 font-semibold text-muted-foreground hover:text-foreground">
              {t("skip")}
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? finish() : setStep(step + 1))}
            disabled={id === "name" && !a.name.trim()}
            className="key-3d ml-auto flex h-12 items-center gap-2 rounded-md bg-saffron px-6 font-bold text-foreground disabled:opacity-40 [--key-edge:oklch(0.55_0.12_122)]"
          >
            {last ? t("start") : t("next")}
            <ArrowRight className="size-4" aria-hidden />
          </button>
        </div>
      </section>
    </div>
  );
}
