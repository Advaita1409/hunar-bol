"use client";

import type { Draft } from "@/lib/parse";
import { useI18n, type Key } from "@/lib/i18n";
import { Badge, Button, Card, INPUT } from "@/components/kit";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Icon } from "@/components/Icon";

export type Fields = { employer: string; site: string; hours: string; amount: string };

type Props = {
  fields: Fields;
  onChange: (f: Fields) => void;
  onConfirm: () => void;
  onCancel: () => void;
  unsure: (keyof Fields)[];
  /** Tells the worker they can answer by voice: yes, no, or fix one field. */
  hint?: string;
};

const LABEL_KEYS: Record<keyof Fields, Key> = {
  employer: "labelEmployer",
  site: "labelSite",
  hours: "labelHours",
  amount: "labelAmount",
};

export function ConfirmCard({ fields, onChange, onConfirm, onCancel, unsure, hint }: Props) {
  const { t } = useI18n();
  return (
    <Card className="animate-rise border-primary/30 shadow-lg shadow-primary/10">
      <p className="flex items-center gap-2 text-sm font-semibold text-primary">
        <Icon name="check" className="size-4" />
        {t("confirmTitle")}
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {(Object.keys(LABEL_KEYS) as (keyof Fields)[]).map((k) => (
          <div key={k} className="grid gap-2">
            <Label htmlFor={`cf-${k}`} className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              {t(LABEL_KEYS[k])}
              {unsure.includes(k) && <Badge>{t("checkAgain")}</Badge>}
            </Label>
            <Input
              id={`cf-${k}`}
              value={fields[k]}
              onChange={(e) => onChange({ ...fields, [k]: e.target.value })}
              inputMode={k === "hours" || k === "amount" ? "numeric" : "text"}
              aria-invalid={unsure.includes(k) || undefined}
              className={`${INPUT} text-lg md:text-lg`}
            />
          </div>
        ))}
      </div>
      {hint && (
        <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
          <Icon name="mic" className="mt-0.5 size-4 text-primary" />
          {hint}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="ghost" icon="edit" onClick={onCancel}>
          {t("edit")}
        </Button>
        <Button variant="success" icon="check" onClick={onConfirm}>
          {t("yesSave")}
        </Button>
      </div>
    </Card>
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
