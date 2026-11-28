"use client";

import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icon";
import { Button, Card, Field } from "@/components/kit";
import { VoiceProfile } from "@/components/VoiceProfile";
import { useI18n, type Key } from "@/lib/i18n";
import { EMPTY_PROFILE, loadProfile, saveProfile, type Profile } from "@/lib/profile";
import { loadEntries, summarise } from "@/lib/store";
import { useDataVersion } from "@/lib/useSync";
import { toast } from "sonner";

const FIELDS: { k: keyof Profile; label: Key; hint?: Key; numeric?: boolean }[] = [
  { k: "name", label: "profileName" },
  { k: "phone", label: "profilePhone", numeric: true },
  { k: "city", label: "profileCity" },
  { k: "skills", label: "profileSkills", hint: "profileSkillsHint" },
  { k: "experience", label: "profileExperience", numeric: true },
  { k: "dailyRate", label: "profileRate", numeric: true },
  { k: "langs", label: "profileLangs", hint: "profileLangsHint" },
];

export default function ProfilePage() {
  const { t, money } = useI18n();
  const [p, setP] = useState<Profile>(EMPTY_PROFILE);
  const [saved, setSaved] = useState(false);
  const [days, setDays] = useState(0);
  const dirty = useRef(false);

  const version = useDataVersion();
  useEffect(() => {
    // Do not overwrite what the worker is typing when synced data arrives.
    if (!dirty.current) setP(loadProfile());
    setDays(summarise(loadEntries()).days);
  }, [version]);

  const skills = p.skills.split(",").map((s) => s.trim()).filter(Boolean);
  const initials = p.name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <>
      <PageHeader title={t("profileTitle")} sub={t("profileSub")} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] lg:items-start">
        {/* Work card preview: what an employer would see */}
        <section className="surface-3d-dark rounded-3xl bg-gradient-to-br from-[oklch(0.28_0.03_55)] to-foreground p-6 text-white md:p-8 lg:sticky lg:top-24">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/50">{t("workCard")}</p>
          <div className="mt-4 flex items-center gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-saffron to-saffron-deep text-xl font-bold">
              {initials || <Icon name="user" className="h-7 w-7" />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xl font-bold">{p.name || t("profileNamePlaceholder")}</p>
              <p className="flex items-center gap-1 text-sm text-white/60">
                <Icon name="pin" className="h-4 w-4" />
                {p.city || "—"}
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {skills.length ? (
              skills.map((s) => (
                <span key={s} className="rounded-full bg-card/10 px-3 py-1 text-sm">
                  {s}
                </span>
              ))
            ) : (
              <span className="text-sm text-white/50">{t("profileNoSkills")}</span>
            )}
          </div>
          <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-5 text-center">
            <div>
              <dt className="text-xs text-white/50">{t("profileExperience")}</dt>
              <dd className="mt-1 font-bold">{p.experience ? t("yearsUnit", { n: p.experience }) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-white/50">{t("profileRate")}</dt>
              <dd className="mt-1 font-bold">{p.dailyRate ? money(Number(p.dailyRate)) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-white/50">{t("statDays")}</dt>
              <dd className="mt-1 font-bold">{days}</dd>
            </div>
          </dl>
        </section>

        <div className="flex flex-col gap-6">
        <VoiceProfile
          onAccept={(fields) => {
            // Merge what was heard into the form and save it straight away (the worker already said yes).
            const next = { ...p, ...fields };
            setP(next);
            saveProfile(next);
            dirty.current = false;
            setSaved(true);
            toast.success(t("profileSaved"));
          }}
        />
        <Card>
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              saveProfile(p);
              dirty.current = false;
              setSaved(true);
              toast.success(t("profileSaved"));
            }}
          >
            {FIELDS.map((f) => (
              <Field
                key={f.k}
                label={t(f.label)}
                hint={f.hint ? t(f.hint) : undefined}
                inputMode={f.numeric ? "numeric" : "text"}
                value={p[f.k]}
                onChange={(e) => {
                  setSaved(false);
                  dirty.current = true;
                  setP({ ...p, [f.k]: f.numeric ? e.target.value.replace(/[^0-9]/g, "") : e.target.value });
                }}
              />
            ))}
            <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
              <Button type="submit" variant="primary" icon="check">
                {t("saveProfile")}
              </Button>
              {saved && (
                <p className="text-sm font-semibold text-leaf" role="status">
                  {t("profileSaved")}
                </p>
              )}
            </div>
          </form>
        </Card>
        </div>
      </div>
    </>
  );
}
