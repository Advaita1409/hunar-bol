"use client";

import { PageHeader } from "@/components/PageHeader";
import { useI18n, type Lang } from "@/lib/i18n";

const LANGS: { code: Lang; label: string }[] = [
  { code: "hi", label: "हिन्दी" },
  { code: "en", label: "English" },
];

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  return (
    <>
      <PageHeader title={t("settingsTitle")} sub={t("settingsSub")} />
      <section className="rounded-3xl bg-white p-5 ring-1 ring-black/5 md:p-6">
        <h2 className="text-sm font-semibold text-ink/70">{t("settingsLang")}</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 md:max-w-sm">
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              aria-pressed={lang === l.code}
              onClick={() => setLang(l.code)}
              className={`h-14 rounded-2xl text-base font-semibold transition active:scale-95 ${
                lang === l.code ? "bg-ink text-white" : "border border-ink/15 text-ink/70"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </section>
      <section className="mt-4 rounded-3xl bg-white p-5 ring-1 ring-black/5 md:p-6">
        <h2 className="text-sm font-semibold text-ink/70">{t("settingsAccess")}</h2>
        <p className="mt-2 text-sm text-ink/60">{t("accessNote")}</p>
      </section>
    </>
  );
}
