"use client";

// Switch between "I do the work" and "Need work done". One tap; the navigation and home change.

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Icon } from "@/components/Icon";
import { useAuth, type Role } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function PersonaSwitch({ large, dark }: { large?: boolean; dark?: boolean }) {
  const { t } = useI18n();
  const { role, switchRole, state } = useAuth();
  const router = useRouter();
  if (state !== "signed-in") return null;

  async function go(r: Role) {
    if (r === role) return;
    try {
      await switchRole(r);
      toast.success(t("switched", { role: t(r === "seeker" ? "roleSeekerShort" : "roleProviderShort") }));
      router.push(r === "seeker" ? "/jobs" : "/");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("apiOffline"));
    }
  }

  const opts: { id: Role; label: "roleProvider" | "roleSeeker"; short: "roleProviderShort" | "roleSeekerShort" }[] = [
    { id: "provider", label: "roleProvider", short: "roleProviderShort" },
    { id: "seeker", label: "roleSeeker", short: "roleSeekerShort" },
  ];

  return (
    <div role="radiogroup" aria-label={t("activeRole")} className={cn("flex rounded-lg p-0.5", dark ? "bg-background/10" : "border border-border bg-card", large && "flex-col gap-1 rounded-xl p-1")}>
      {opts.map((o) => {
        const on = role === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => void go(o.id)}
            className={cn(
              "flex flex-1 items-center gap-1.5 rounded-md font-semibold transition-colors",
              large ? "min-h-12 justify-start rounded-lg px-3 py-2 text-left text-sm" : "h-8 justify-center whitespace-nowrap px-2.5 text-xs",
              on ? (dark ? "bg-saffron text-foreground" : "bg-foreground text-background") : dark ? "text-background/60" : "text-muted-foreground",
            )}
          >
            <Icon name={o.id === "provider" ? "jobs" : "home"} className={large ? "size-5" : "size-3.5"} />
            {t(large ? o.label : o.short)}
          </button>
        );
      })}
    </div>
  );
}
