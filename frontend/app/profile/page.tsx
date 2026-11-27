"use client";

import { PageHeader } from "@/components/PageHeader";
import { useI18n } from "@/lib/i18n";

const FIELDS = ["profileName", "profileCity", "profileSkills", "profileLangs"] as const;

export default function ProfilePage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t("profileTitle")} sub={t("profileSub")} />
      <form className="grid gap-4 md:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
        {FIELDS.map((f) => (
          <label key={f} className="block">
            <span className="text-sm font-semibold text-ink/70">{t(f)}</span>
            <input className="mt-1 h-14 w-full rounded-2xl border border-ink/10 bg-white px-4 text-base outline-none focus:border-saffron focus:ring-4 focus:ring-saffron/20" />
          </label>
        ))}
        <p className="rounded-2xl bg-white/60 p-4 text-sm text-ink/60 md:col-span-2">{t("profileNote")}</p>
      </form>
    </>
  );
}
