"use client";

// Sign in / create account. Default: mobile number → one-time code (OTP) → in; a new number then
// picks a name and role. "Use PIN instead" keeps the older phone + PIN sign-in.

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button, Card, Field } from "@/components/kit";
import { Icon } from "@/components/Icon";
import { api, ApiError, useAuth, type Me, type Role } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const [usePin, setUsePin] = useState(false);
  return <Suspense>{usePin ? <Login onOtp={() => setUsePin(false)} /> : <OtpLogin onPin={() => setUsePin(true)} />}</Suspense>;
}

type Step = "phone" | "code" | "profile";

function OtpLogin({ onPin }: { onPin: () => void }) {
  const { t, lang } = useI18n();
  const { acceptSession } = useAuth();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [needPin, setNeedPin] = useState(false);
  const [demo, setDemo] = useState("");
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("provider");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("apiOffline"));
    } finally {
      setBusy(false);
    }
  }

  const send = () =>
    run(async () => {
      const r = await api<{ sent: boolean; demo_code?: string; resend_in: number }>("/api/auth/otp/request", { method: "POST", json: { phone } });
      setDemo(r.demo_code ?? "");
      setWait(r.resend_in);
      setCode("");
      setStep("code");
      toast.success(r.sent ? t("otpSent") : t("otpDemo"));
    });

  const verify = () =>
    run(async () => {
      try {
        const r = await api<{ status: string; signup_token?: string } & Partial<Me>>("/api/auth/otp/verify", {
          method: "POST",
          json: { phone, code, pin: needPin ? pin : undefined },
        });
        if (r.status === "new_user") {
          setToken(r.signup_token ?? "");
          setStep("profile");
        } else acceptSession(r as Me);
      } catch (e) {
        if (e instanceof ApiError && e.detail === "pin required") {
          setNeedPin(true);
          throw new Error(t("otpNeedPin"));
        }
        throw e;
      }
    });

  const complete = () =>
    run(async () => {
      acceptSession(await api<Me>("/api/auth/otp/complete", { method: "POST", json: { signup_token: token, name, role, language: lang } }));
    });

  const roles: { id: Role; title: "roleSeeker" | "roleProvider"; body: "roleSeekerBody" | "roleProviderBody" }[] = [
    { id: "provider", title: "roleProvider", body: "roleProviderBody" },
    { id: "seeker", title: "roleSeeker", body: "roleSeekerBody" },
  ];
  const phoneOk = phone.replace(/\D/g, "").length >= 10;

  return (
    <div className="mx-auto grid w-full max-w-md gap-6 py-4">
      <div className="text-center">
        <p className="label-mono text-leaf">{t("appTagline")}</p>
        <h1 className="font-display mt-2 text-4xl font-extrabold leading-[1.05] tracking-tight">
          {t(step === "profile" ? "signUpTitle" : "otpTitle")}
        </h1>
        <p className="mt-2 text-muted-foreground">{step === "code" ? t("otpEnter", { phone }) : step === "profile" ? t("signUpBody") : t("otpBody")}</p>
      </div>

      <form
        className="grid gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void (step === "phone" ? send() : step === "code" ? verify() : complete());
        }}
      >
        {step === "phone" && (
          <Field
            label={t("phoneLabel")}
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d +]/g, "").slice(0, 16))}
            autoFocus
          />
        )}

        {step === "code" && (
          <>
            {demo && (
              <p role="status" className="rounded-lg border border-dashed border-saffron-deep bg-secondary p-3 text-sm">
                {t("otpDemoNote")} <span className="font-mono text-lg font-bold tracking-[0.3em]">{demo}</span>
              </p>
            )}
            <Field
              label={t("otpLabel")}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="tracking-[0.5em]"
              autoFocus
            />
            {needPin && (
              <Field label={t("pinLabel")} type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} />
            )}
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => setStep("phone")} className="font-semibold underline underline-offset-4">
                {t("otpChangeNumber")}
              </button>
              <button type="button" disabled={wait > 0 || busy} onClick={() => void send()} className="font-semibold underline underline-offset-4 disabled:no-underline disabled:opacity-50">
                {wait > 0 ? t("otpResendIn", { s: wait }) : t("otpResend")}
              </button>
            </div>
          </>
        )}

        {step === "profile" && (
          <>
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
            <Field label={t("yourName")} value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} autoComplete="name" autoFocus />
          </>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button
          type="submit"
          variant="primary"
          className="h-14 rounded-full text-lg"
          disabled={busy || (step === "phone" ? !phoneOk : step === "code" ? code.length !== 6 || (needPin && pin.length !== 6) : !name.trim())}
        >
          {t(step === "phone" ? "otpSend" : step === "code" ? "otpVerify" : "signUp")}
        </Button>
      </form>

      {step === "phone" && (
        <button type="button" onClick={onPin} className="text-sm font-semibold underline underline-offset-4">
          {t("usePinInstead")}
        </button>
      )}

      <p className="flex items-start justify-center gap-2 text-center text-xs text-muted-foreground">
        <Icon name="shield" className="mt-0.5 size-3.5 shrink-0" />
        {t("guestNote")}
      </p>
    </div>
  );
}

function Login({ onOtp }: { onOtp: () => void }) {
  const { t, lang } = useI18n();
  const { login, register } = useAuth();
  const params = useSearchParams();
  const [mode, setMode] = useState<"in" | "up">(params.get("mode") === "up" ? "up" : "in");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>((params.get("role") as Role) || "provider");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const me = mode === "in" ? await login(phone, pin) : await register({ phone, pin, name, role, language: lang });
      // The app shell's routing guard now sends them on to `next` or their home.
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
    <div className="mx-auto grid w-full max-w-md gap-6 py-4">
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
      <button type="button" onClick={onOtp} className="text-sm font-semibold underline underline-offset-4">
        {t("useOtpInstead")}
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
