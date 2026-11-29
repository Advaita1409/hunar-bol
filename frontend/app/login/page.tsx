"use client";

// Sign in / create account. Phone + 6-digit PIN, and on sign-up the persona to start with.
// Either way the person can hold both personas later and switch from the header.

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { Button, Card, Field } from "@/components/kit";
import { Icon } from "@/components/Icon";
import { useAuth, type Role } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

function Login() {
  const { t, lang } = useI18n();
  const { login, register } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"in" | "up">(params.get("mode") === "up" ? "up" : "in");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>((params.get("role") as Role) || "provider");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const next = params.get("next") || "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const me = mode === "in" ? await login(phone, pin) : await register({ phone, pin, name, role, language: lang });
      router.push(next || (me.user.active_role === "seeker" ? "/jobs" : "/"));
      toast.success(t("switched", { role: t(me.user.active_role === "seeker" ? "roleSeekerShort" : "roleProviderShort") }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("apiOffline"));
    } finally {
      setBusy(false);
    }
  }

  const roles: { id: Role; title: "roleSeeker" | "roleProvider"; body: "roleSeekerBody" | "roleProviderBody" }[] = [
    { id: "provider", title: "roleProvider", body: "roleProviderBody" },
    { id: "seeker", title: "roleSeeker", body: "roleSeekerBody" },
  ];

  return (
    <div className="mx-auto grid max-w-md gap-6 py-4">
      <div>
        <p className="label-mono text-muted-foreground">{t(mode === "in" ? "signIn" : "signUp")}</p>
        <h1 className="font-display mt-1 text-4xl font-extrabold leading-[1.05] tracking-tight">{t(mode === "in" ? "signInTitle" : "signUpTitle")}</h1>
        <p className="mt-2 text-muted-foreground">{t(mode === "in" ? "signInBody" : "signUpBody")}</p>
      </div>

      <form onSubmit={submit} className="grid gap-4" noValidate>
        {mode === "up" && (
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-semibold">{t("iWantTo")}</legend>
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={role === r.id}
                onClick={() => setRole(r.id)}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-4 text-left transition-colors",
                  role === r.id ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/40",
                )}
              >
                <Icon name={r.id === "provider" ? "jobs" : "home"} className="mt-0.5 size-5" />
                <span>
                  <span className="font-display block text-lg font-bold leading-tight">{t(r.title)}</span>
                  <span className={cn("text-sm", role === r.id ? "text-background/70" : "text-muted-foreground")}>{t(r.body)}</span>
                </span>
              </button>
            ))}
          </fieldset>
        )}
        {mode === "up" && <Field label={t("yourName")} value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} autoComplete="name" />}
        <Field
          label={t("phoneLabel")}
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="98765 43210"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/[^\d +]/g, "").slice(0, 16))}
          required
        />
        <Field
          label={t("pinLabel")}
          hint={t("pinHint")}
          type="password"
          inputMode="numeric"
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className="tracking-[0.5em]"
          required
        />
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={busy || pin.length !== 6 || phone.replace(/\D/g, "").length < 10}>
          {t(mode === "in" ? "signIn" : "signUp")}
        </Button>
      </form>

      <button type="button" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(""); }} className="text-sm font-semibold underline underline-offset-4">
        {t(mode === "in" ? "noAccount" : "haveAccount")}
      </button>

      <Card className="text-sm text-muted-foreground">
        <p className="flex gap-2">
          <Icon name="shield" className="mt-0.5 size-4" />
          {t("guestNote")}
        </p>
      </Card>
    </div>
  );
}
