"use client";

import type { Draft } from "@/lib/parse";
import { useI18n, type Key } from "@/lib/i18n";

export type Fields = { employer: string; site: string; hours: string; amount: string };

type Props = {
  fields: Fields;
  onChange: (f: Fields) => void;
  onConfirm: () => void;
  onCancel: () => void;
  unsure: (keyof Fields)[];
};

const LABEL_KEYS: Record<keyof Fields, Key> = {
  employer: "labelEmployer",
  site: "labelSite",
  hours: "labelHours",
  amount: "labelAmount",
};

export function ConfirmCard({ fields, onChange, onConfirm, onCancel, unsure }: Props) {
  const { t } = useI18n();
  return (
    <section className="animate-rise rounded-3xl bg-white p-5 shadow-[0_24px_60px_-28px_rgba(20,18,26,0.35)] ring-1 ring-black/5">
      <p className="text-sm font-medium text-ink/60">{t("confirmTitle")}</p>
      <div className="mt-4 space-y-3">
        {(Object.keys(LABEL_KEYS) as (keyof Fields)[]).map((k) => (
          <label key={k} className="block">
            <span className="flex items-center gap-2 text-sm font-semibold text-ink/70">
              {t(LABEL_KEYS[k])}
              {unsure.includes(k) && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{t("checkAgain")}</span>
              )}
            </span>
            <input
              value={fields[k]}
              onChange={(e) => onChange({ ...fields, [k]: e.target.value })}
              inputMode={k === "hours" || k === "amount" ? "numeric" : "text"}
              className="mt-1 h-14 w-full rounded-2xl border border-ink/10 bg-mist px-4 text-lg outline-none transition focus:border-saffron focus:ring-4 focus:ring-saffron/20"
            />
          </label>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button onClick={onCancel} className="h-14 rounded-2xl border border-ink/15 text-base font-semibold text-ink/70 transition active:scale-95">
          {t("edit")}
        </button>
        <button onClick={onConfirm} className="h-14 rounded-2xl bg-leaf text-base font-semibold text-white shadow-[0_12px_30px_-12px_rgba(20,184,122,0.8)] transition active:scale-95">
          {t("yesSave")}
        </button>
      </div>
    </section>
  );
}

export function draftToFields(d: Draft): Fields {
  return {
    employer: d.employer ?? "",
    site: d.site ?? "",
    hours: d.hours?.toString() ?? "",
    amount: d.amount?.toString() ?? "",
  };
}
