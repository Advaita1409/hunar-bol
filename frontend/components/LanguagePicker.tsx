"use client";

import { useI18n, type Lang } from "@/lib/i18n";

const OPTIONS: { code: Lang; label: string }[] = [
  { code: "hi", label: "हिन्दी" },
  { code: "en", label: "English" },
];

export function LanguagePicker() {
  const { lang, setLang, t } = useI18n();
  return (
    <label className="flex items-center gap-2 text-xs font-semibold text-ink/60">
      <span className="sr-only">{t("langLabel")}</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        aria-label={t("langLabel")}
        className="h-9 rounded-full bg-white/80 px-3 text-xs font-semibold text-ink/70 ring-1 ring-black/5 outline-none focus:ring-4 focus:ring-saffron/20"
      >
        {OPTIONS.map((o) => (
          <option key={o.code} value={o.code}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
