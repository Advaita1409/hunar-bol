// App-level building blocks on top of shadcn/ui, sized for thumbs and for people new to smartphones:
// buttons are at least 44px tall and every input has a visible label.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button as UIButton } from "@/components/ui/button";
import { Card as UICard, CardContent } from "@/components/ui/card";
import { Badge as UIBadge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Icon, type IconName } from "@/components/Icon";

type Variant = "primary" | "dark" | "ghost" | "danger" | "success";

const MAP: Record<Variant, { variant: ComponentProps<typeof UIButton>["variant"]; className: string }> = {
  primary: { variant: "default", className: "key-3d bg-gradient-to-b from-saffron to-saffron-deep hover:brightness-105" },
  dark: { variant: "default", className: "key-3d bg-foreground text-background hover:bg-foreground/90 [--key-edge:oklch(0.08_0.01_60)]" },
  ghost: { variant: "outline", className: "bg-card" },
  danger: { variant: "destructive", className: "" },
  success: { variant: "default", className: "key-3d bg-gradient-to-b from-leaf to-emerald-600 text-white hover:brightness-105 [--key-edge:oklch(0.45_0.12_160)]" },
};

const SIZE = "h-11 gap-2 rounded-xl px-5 text-base font-semibold md:h-12 [&_svg:not([class*='size-'])]:size-5";

export function Button({
  variant = "dark",
  icon,
  className,
  children,
  ...rest
}: ComponentProps<"button"> & { variant?: Variant; icon?: IconName }) {
  const m = MAP[variant];
  return (
    <UIButton {...rest} variant={m.variant} className={cn(SIZE, m.className, className)}>
      {icon && <Icon name={icon} />}
      {children}
    </UIButton>
  );
}

export function ButtonLink({
  href,
  variant = "dark",
  icon,
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  icon?: IconName;
  className?: string;
  children: ReactNode;
}) {
  const m = MAP[variant];
  return (
    <UIButton asChild variant={m.variant} className={cn(SIZE, m.className, className)}>
      <Link href={href}>
        {icon && <Icon name={icon} />}
        {children}
      </Link>
    </UIButton>
  );
}

const TILE = {
  saffron: { a: "oklch(0.82 0.15 65)", b: "oklch(0.63 0.21 40)", sh: "oklch(0.55 0.2 40 / 0.6)" },
  leaf: { a: "oklch(0.84 0.13 165)", b: "oklch(0.6 0.15 160)", sh: "oklch(0.5 0.14 160 / 0.55)" },
  ink: { a: "oklch(0.5 0.03 60)", b: "oklch(0.22 0.02 60)", sh: "oklch(0.2 0.02 60 / 0.5)" },
  sky: { a: "oklch(0.83 0.1 235)", b: "oklch(0.58 0.16 255)", sh: "oklch(0.5 0.15 255 / 0.5)" },
  violet: { a: "oklch(0.8 0.12 300)", b: "oklch(0.55 0.2 295)", sh: "oklch(0.5 0.2 295 / 0.5)" },
} as const;
export type TileTone = keyof typeof TILE;

/** A glossy 3D icon tile. */
export function IconTile({ icon, tone = "saffron", size = "md" }: { icon: IconName; tone?: TileTone; size?: "sm" | "md" | "lg" }) {
  const t = TILE[tone];
  const sz = { sm: "size-8 rounded-lg [&_svg]:size-4", md: "size-11 rounded-xl [&_svg]:size-5", lg: "size-14 rounded-2xl [&_svg]:size-7" }[size];
  return (
    <span
      className={cn("tile-3d grid shrink-0 place-items-center", sz)}
      style={{ ["--tile-a" as string]: t.a, ["--tile-b" as string]: t.b, ["--tile-shadow" as string]: t.sh }}
      aria-hidden
    >
      <Icon name={icon} />
    </span>
  );
}

/** A padded card for forms and content blocks. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <UICard className={cn("surface-3d rounded-2xl py-5 ring-0 md:py-6", className)}>
      <CardContent className="px-5 md:px-6">{children}</CardContent>
    </UICard>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold tracking-tight text-muted-foreground">{children}</h2>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
  tone = "light",
}: {
  label: string;
  value: string;
  icon?: IconName;
  tone?: "light" | "dark" | "saffron" | "leaf";
}) {
  const tones = {
    light: "bg-card text-card-foreground surface-3d",
    dark: "bg-foreground text-background surface-3d-dark",
    saffron: "bg-gradient-to-br from-secondary to-card text-secondary-foreground surface-3d",
    leaf: "bg-gradient-to-br from-leaf/15 to-card text-emerald-800 surface-3d",
  };
  const tileTone: Record<string, TileTone> = { light: "sky", dark: "ink", saffron: "saffron", leaf: "leaf" };
  return (
    <UICard className={cn("gap-3 rounded-2xl px-4 py-4 ring-0 md:px-5", tones[tone])}>
      <div className="flex items-center gap-2.5 text-xs font-medium opacity-90 md:text-sm">
        {icon && <IconTile icon={icon} tone={tileTone[tone]} size="sm" />}
        {label}
      </div>
      <p className="text-2xl font-bold tracking-tight tabular-nums md:text-3xl">{value}</p>
    </UICard>
  );
}

export function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-card/60 p-8 text-center">
      <IconTile icon="mic" size="lg" />
      <p className="max-w-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}

export function Badge({ children, tone = "saffron" }: { children: ReactNode; tone?: "saffron" | "leaf" | "ink" }) {
  const tones = {
    saffron: "bg-secondary text-secondary-foreground",
    leaf: "bg-leaf/15 text-emerald-700",
    ink: "bg-muted text-muted-foreground",
  };
  return (
    <UIBadge variant="secondary" className={cn("rounded-full px-2.5 font-semibold", tones[tone])}>
      {children}
    </UIBadge>
  );
}

export const INPUT = "h-12 rounded-xl bg-card px-4 text-base md:text-base";

export function Field({
  label,
  hint,
  id,
  className,
  ...rest
}: ComponentProps<"input"> & { label: string; hint?: string }) {
  const fid = id ?? `f-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="grid gap-2">
      <Label htmlFor={fid} className="text-sm font-semibold">
        {label}
      </Label>
      <Input id={fid} {...rest} className={cn(INPUT, className)} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = `t-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <Label htmlFor={id} className="grid cursor-pointer gap-0.5 font-normal">
        <span className="font-semibold">{label}</span>
        {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} className="scale-125" />
    </div>
  );
}

/** A pill used for filters (employer, month). */
export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <UIButton
      type="button"
      variant={active ? "default" : "outline"}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-10 shrink-0 rounded-full px-4 text-sm font-medium",
        active ? "bg-foreground text-background hover:bg-foreground/90" : "bg-card",
      )}
    >
      {children}
    </UIButton>
  );
}

/** Two or more big choice buttons, e.g. picking a language. */
export function ChoiceGrid<T extends string>({
  options,
  value,
  onChange,
  big,
}: {
  options: { value: T; label: string; sub?: string }[];
  value: T;
  onChange: (v: T) => void;
  big?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl border-2 px-2 font-semibold leading-tight transition active:scale-[0.98]",
              big ? "h-16 text-lg" : "h-14 text-base",
              on ? "border-primary bg-secondary text-secondary-foreground" : "border-border bg-card hover:border-primary/40",
            )}
          >
            <span className="flex items-center gap-1.5">
              {on && <Icon name="check" className="size-4" />}
              {o.label}
            </span>
            {o.sub && o.sub !== o.label && <span className="text-xs font-normal text-muted-foreground">{o.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}
