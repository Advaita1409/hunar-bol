"use client";

import { useMemo } from "react";
import { Badge, Button, Card, Chip, INPUT } from "@/components/kit";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Icon } from "@/components/Icon";
import { useI18n } from "@/lib/i18n";
import { owedByEmployer, type Entry } from "@/lib/store";

export type PayDraft = { employer: string; amount: string };

/** How alike two names are: 0 means identical. Used to suggest the employer the worker meant. */
function distance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}

const norm = (s: string) => s.toLowerCase().replace(/\s+ji$/, "").trim();

/** The employer names on record that best match what was heard, closest first. */
export function matchEmployer(heard: string, entries: Entry[]) {
  const names = [...new Set(entries.map((e) => e.employer))];
  const h = norm(heard);
  const exact = names.find((n) => norm(n) === h) ?? null;
  const close = names
    .map((n) => ({ n, d: norm(n).startsWith(h) || h.startsWith(norm(n)) ? 0.5 : distance(norm(n), h) }))
    .filter((x) => h && x.d <= Math.max(2, Math.floor(h.length / 3)))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.n);
  return { exact, suggestions: exact ? [] : close.length ? close : names };
}

/**
 * Money is never saved straight from speech. The worker sees who paid and how much, can fix either,
 * and must pick a known employer when the name heard does not match one exactly.
 */
export function PaymentConfirm({
  draft,
  entries,
  onChange,
  onConfirm,
  onCancel,
  hint,
}: {
  hint?: string;
  draft: PayDraft;
  entries: Entry[];
  onChange: (d: PayDraft) => void;
  onConfirm: (employer: string, amount: number) => void;
  onCancel: () => void;
}) {
  const { t, money } = useI18n();
  const { exact, suggestions } = useMemo(() => matchEmployer(draft.employer, entries), [draft.employer, entries]);
  const owed = owedByEmployer(entries).find((o) => o.employer === exact)?.owed ?? 0;
  const amount = Number(draft.amount);
  const valid = Boolean(exact) && amount > 0;

  return (
    <Card className="animate-rise border-leaf/40">
      <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
        <Icon name="wallet" className="size-4" />
        {t("payConfirmTitle")}
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="pay-employer" className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {t("labelEmployer")}
            {!exact && <Badge>{t("checkAgain")}</Badge>}
          </Label>
          <Input id="pay-employer" value={draft.employer} onChange={(e) => onChange({ ...draft, employer: e.target.value })} className={`${INPUT} text-lg md:text-lg`} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="pay-amount" className="text-sm font-semibold">
            {t("labelAmount")}
          </Label>
          <Input
            id="pay-amount"
            inputMode="numeric"
            value={draft.amount}
            onChange={(e) => onChange({ ...draft, amount: e.target.value.replace(/[^0-9]/g, "") })}
            className={`${INPUT} text-lg md:text-lg`}
          />
        </div>
      </div>

      {!exact && suggestions.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold">{t("whichEmployer")}</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.slice(0, 6).map((n) => (
              <Chip key={n} active={false} onClick={() => onChange({ ...draft, employer: n })}>
                {n}
              </Chip>
            ))}
          </div>
        </div>
      )}
      {!exact && suggestions.length === 0 && <p className="mt-4 text-sm text-muted-foreground">{t("noEmployersYet")}</p>}

      {exact && amount > 0 && (
        <p className="mt-4 rounded-xl bg-leaf/10 p-3 text-base font-semibold text-emerald-800" aria-live="polite">
          {t("payReadback", { employer: exact, amount: money(amount) })}
          {amount > owed && <span className="mt-1 block text-sm font-medium text-amber-700">{t("payMoreThanDue", { amount: money(owed) })}</span>}
        </p>
      )}

      {hint && (
        <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
          <Icon name="mic" className="mt-0.5 size-4 text-primary" />
          {hint}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="ghost" icon="close" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button variant="success" icon="check" disabled={!valid} onClick={() => exact && onConfirm(exact, amount)}>
          {t("yesSave")}
        </Button>
      </div>
    </Card>
  );
}
