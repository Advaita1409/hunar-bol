"use client";

// The account: which persona is active (switch any time), both profiles, and sign out.

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button, Card, Field, SectionTitle, Toggle } from "@/components/kit";
import { PageHeader } from "@/components/PageHeader";
import { SignInGate } from "@/components/jobs/shared";
import { PersonaSwitch } from "@/components/PersonaSwitch";
import { api, TRADES, useAuth, type ProviderProfile, type SeekerProfile } from "@/lib/auth";
import { useI18n, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function AccountPage() {
  const { t } = useI18n();
  const { state, me, saveProfile, logout } = useAuth();
  const router = useRouter();
  const [seeker, setSeeker] = useState<SeekerProfile>({ name: "", city: "", area: "", address_note: "" });
  const [prov, setProv] = useState<Partial<ProviderProfile>>({});

  useEffect(() => {
    if (me?.profiles.seeker) setSeeker(me.profiles.seeker);
    if (me?.profiles.provider) setProv(me.profiles.provider);
  }, [me]);

  if (state !== "signed-in" || !me) return <SignInGate next="/account" />;

  async function save(role: "seeker" | "provider") {
    try {
      await saveProfile(role, role === "seeker" ? seeker : { ...prov, rating: undefined, rating_count: undefined, jobs_done: undefined });
      toast.success(t("saved"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("apiOffline"));
    }
  }

  return (
    <div className="grid gap-8">
      <PageHeader
        title={t("accountTitle")}
        sub={t("signedInAs", { phone: me.user.username ?? me.user.phone.replace(/(\d{5})(\d{5})/, "$1 $2") })}
        actions={
          <Button
            variant="ghost"
            icon="logout"
            onClick={async () => {
              await logout();
              router.push("/");
            }}
          >
            {t("signOut")}
          </Button>
        }
      />

      <section>
        <SectionTitle>{t("activeRole")}</SectionTitle>
        <PersonaSwitch large />
      </section>

      <section className={cn("grid gap-4", me.user.active_role === "seeker" && "order-last")}>
        <SectionTitle>{t("providerProfile")}</SectionTitle>
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("yourName")} value={prov.name ?? ""} onChange={(e) => setProv({ ...prov, name: e.target.value })} />
            <label className="grid gap-2">
              <span className="text-sm font-semibold">{t("tradeLabel")}</span>
              <select value={prov.trade ?? ""} onChange={(e) => setProv({ ...prov, trade: e.target.value })} className="h-12 rounded-xl border bg-card px-3 text-base">
                <option value="">{t("chooseTrade")}</option>
                {TRADES.map((tr) => (
                  <option key={tr} value={tr}>
                    {t(`trade_${tr}` as Key)}
                  </option>
                ))}
              </select>
            </label>
            <Field label={t("areasLabel")} placeholder={t("areasPh")} value={prov.areas ?? ""} onChange={(e) => setProv({ ...prov, areas: e.target.value })} />
            <Field label={t("cityLabel")} value={prov.city ?? ""} onChange={(e) => setProv({ ...prov, city: e.target.value })} />
            <Field label={t("experienceLabel")} inputMode="numeric" value={prov.experience_years ?? 0} onChange={(e) => setProv({ ...prov, experience_years: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
            <Field label={t("dailyRateLabel")} inputMode="numeric" value={prov.daily_rate ?? 0} onChange={(e) => setProv({ ...prov, daily_rate: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
          </div>
          <Toggle label={t("availableLabel")} checked={prov.available ?? true} onChange={(v) => setProv({ ...prov, available: v })} />
          <Button variant="dark" icon="check" onClick={() => void save("provider")}>
            {t("save")}
          </Button>
        </Card>
      </section>

      <DeleteAccount />

      <section className="grid gap-4">
        <SectionTitle>{t("seekerProfile")}</SectionTitle>
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("yourName")} value={seeker.name} onChange={(e) => setSeeker({ ...seeker, name: e.target.value })} />
            <Field label={t("cityLabel")} value={seeker.city} onChange={(e) => setSeeker({ ...seeker, city: e.target.value })} />
            <Field label={t("areaLabel")} value={seeker.area} onChange={(e) => setSeeker({ ...seeker, area: e.target.value })} />
          </div>
          <Button variant="dark" icon="check" className="mt-4" onClick={() => void save("seeker")}>
            {t("save")}
          </Button>
        </Card>
      </section>
    </div>
  );
}

function DeleteAccount() {
  const { t } = useI18n();
  const { me } = useAuth();
  const hasPassword = !!me?.user.has_password;
  const hasPin = !hasPassword && me?.user.has_pin !== false;
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [demo, setDemo] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  return (
    <section className="order-last grid gap-3 rounded-2xl border border-destructive/30 p-4">
      <p className="font-semibold">{t("deleteAccount")}</p>
      <p className="text-sm text-muted-foreground">{t("deleteAccountBody")}</p>
      {!open ? (
        <Button variant="danger" icon="trash" className="justify-self-start" onClick={() => setOpen(true)}>
          {t("deleteAccount")}
        </Button>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api("/api/auth/delete-account", { method: "POST", json: hasPassword ? { password: pin } : hasPin ? { pin } : { code: pin } });
              for (const k of Object.keys(window.localStorage)) if (k.startsWith("hunarbol.") && k !== "hunarbol.lang.v1") window.localStorage.removeItem(k);
              window.location.replace("/login");
            } catch (err) {
              setError(err instanceof Error ? err.message : t("apiOffline"));
            }
          }}
        >
          {!hasPin && !hasPassword && !codeSent && (
            <Button
              variant="ghost"
              type="button"
              className="justify-self-start"
              onClick={async () => {
                try {
                  const r = await api<{ demo_code?: string }>("/api/auth/otp/request", { method: "POST", json: { phone: me?.user.phone, purpose: "delete" } });
                  setDemo(r.demo_code ?? "");
                  setCodeSent(true);
                } catch (err) {
                  setError(err instanceof Error ? err.message : t("apiOffline"));
                }
              }}
            >
              {t("otpSend")}
            </Button>
          )}
          {demo && <p className="text-sm">{t("otpDemoNote")} <span className="font-mono font-bold tracking-[0.3em]">{demo}</span></p>}
          {hasPassword && <Field label={t("passwordLabel")} type="password" value={pin} onChange={(e) => setPin(e.target.value.slice(0, 128))} />}
          {!hasPassword && (hasPin || codeSent) && (
            <Field label={t(hasPin ? "pinLabel" : "otpLabel")} type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button variant="danger" type="submit" disabled={hasPassword ? pin.length < 1 : pin.length !== 6}>
              {t("deleteForever")}
            </Button>
            <Button variant="ghost" type="button" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
