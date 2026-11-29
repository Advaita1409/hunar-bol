"use client";

// Small, consistent controls for the Avatar Studio. Every choice is a real button with a pressed
// state, so the panel works with a keyboard and a screen reader as well as a thumb.

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function Group({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <fieldset className="border-t border-border py-4 first:border-t-0 first:pt-0">
      <legend className="label-mono mb-3 flex w-full items-center justify-between text-muted-foreground">
        <span>{label}</span>
        {hint && <span className="normal-case tracking-normal">{hint}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

export function Swatches({ colors, value, onChange, label }: { colors: string[]; value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {colors.map((c, i) => {
        const on = c.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${label} ${i + 1}`}
            onClick={() => onChange(c)}
            className={cn(
              "grid size-10 place-items-center rounded-md border transition-transform active:scale-95",
              on ? "border-foreground ring-2 ring-foreground ring-offset-2 ring-offset-card" : "border-black/15 hover:scale-105",
            )}
            style={{ backgroundColor: c }}
          >
            {on && <Check className="size-4 mix-blend-difference" color="white" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

export function Options<T extends string>({
  options,
  value,
  onChange,
  label,
  render,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  render: (v: T) => string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o === value;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o)}
            className={cn(
              "h-10 rounded-md border px-3 text-sm font-medium transition-colors",
              on ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/40",
            )}
          >
            {render(o)}
          </button>
        );
      })}
    </div>
  );
}

export function Toggles<T extends string>({
  options,
  value,
  onChange,
  label,
  render,
  max,
}: {
  options: T[];
  value: T[];
  onChange: (v: T[]) => void;
  label: string;
  render: (v: T) => string;
  max?: number;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map((o) => {
        const on = value.includes(o);
        const full = !on && max !== undefined && value.length >= max;
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            disabled={full}
            onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={cn(
              "flex h-10 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors disabled:opacity-40",
              on ? "border-foreground bg-saffron text-foreground" : "border-border bg-card hover:border-foreground/40",
            )}
          >
            {on && <Check className="size-3.5" aria-hidden />}
            {render(o)}
          </button>
        );
      })}
    </div>
  );
}
