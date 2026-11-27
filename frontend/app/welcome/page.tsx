"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Button, ChoiceGrid } from "@/components/kit";
import { useI18n, type Key, LANGS } from "@/lib/i18n";
import { usePrefs } from "@/lib/prefs";

const STEPS: { icon: IconName; title: Key; body: Key }[] = [
  { icon: "spark", title: "welcome1Title", body: "welcome1Body" },
  { icon: "mic", title: "welcome2Title", body: "welcome2Body" },
  { icon: "dues", title: "welcome3Title", body: "welcome3Body" },
  { icon: "shield", title: "welcome4Title", body: "welcome4Body" },
];


export default function WelcomePage() {
  const { t, lang, setLang } = useI18n();
  const { setPref } = usePrefs();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const last = step === STEPS.length - 1;

  function finish() {
    setPref("onboarded", true);
    router.push("/");
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center text-center md:max-w-2xl">
      <div className="mb-8 flex gap-2" aria-label={t("stepOf", { n: step + 1, total: STEPS.length })}>
        {STEPS.map((_, i) => (
          <span key={i} className={`h-2 rounded-full transition-all ${i === step ? "w-8 bg-saffron" : "w-2 bg-border"}`} />
        ))}
      </div>

      <div key={step} className="animate-rise flex flex-col items-center">
        <span className="grid h-24 w-24 place-items-center tile-3d animate-float rounded-3xl md:h-28 md:w-28">
          <Icon name={s.icon} className="h-10 w-10" />
        </span>
        <h1 className="mt-8 text-3xl font-bold tracking-tight md:text-4xl">{t(s.title)}</h1>
        <p className="mt-3 max-w-md text-lg text-muted-foreground">{t(s.body)}</p>

        {step === 0 && (
          <div className="mt-8 w-full max-w-sm">
            <ChoiceGrid big options={LANGS.map((l) => ({ value: l.code, label: l.label, sub: l.english }))} value={lang} onChange={setLang} />
          </div>
        )}
      </div>

      <div className="mt-10 grid w-full max-w-sm grid-cols-2 gap-3">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep(step - 1)}>
            {t("back")}
          </Button>
        ) : (
          <Button variant="ghost" onClick={finish}>
            {t("skip")}
          </Button>
        )}
        <Button variant="primary" onClick={() => (last ? finish() : setStep(step + 1))}>
          {last ? t("start") : t("next")}
        </Button>
      </div>
    </div>
  );
}
