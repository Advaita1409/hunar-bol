"use client";

import { useEffect, useState } from "react";
import { speak, voiceStatus } from "@/lib/speech";
import { PageHeader } from "@/components/PageHeader";
import { ConfirmDialog } from "@/components/Overlay";
import { Button, Card, ChoiceGrid, Toggle } from "@/components/kit";
import { toast } from "sonner";
import { useI18n, LANGS } from "@/lib/i18n";
import { usePrefs } from "@/lib/prefs";
import { clearAll, loadEntries, loadPayments } from "@/lib/store";
import { clearProfile, loadProfile } from "@/lib/profile";


export default function SettingsPage() {
  const { t, lang, setLang, speechLang } = useI18n();
  const { prefs, setPref } = usePrefs();
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState("");
  const [sarvam, setSarvam] = useState<boolean | null>(null);
  useEffect(() => {
    void voiceStatus().then((s) => setSarvam(s.sarvam_configured));
  }, []);

  function exportData() {
    const data = { exportedAt: new Date().toISOString(), profile: loadProfile(), entries: loadEntries(), payments: loadPayments() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `hunar-bol-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader title={t("settingsTitle")} sub={t("settingsSub")} />

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card>
          <h2 className="text-sm font-semibold text-foreground/80">{t("settingsLang")}</h2>
          <div className="mt-3">
            <ChoiceGrid options={LANGS.map((l) => ({ value: l.code, label: l.label, sub: l.english }))} value={lang} onChange={setLang} />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{t("moreLangsSoon")}</p>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-foreground/80">{t("assistVoice")}</h2>
          <div className="mt-3">
            <ChoiceGrid
              options={[
                { value: "female" as const, label: t("voiceFemale") },
                { value: "male" as const, label: t("voiceMale") },
              ]}
              value={prefs.voiceGender}
              onChange={(g) => {
                setPref("voiceGender", g);
                void speak(t(g === "female" ? "voiceFemaleSample" : "voiceMaleSample"), speechLang);
              }}
            />
          </div>
          <div className="mt-2 divide-y">
            <Toggle label={t("assistHandsFree")} hint={t("handsFreeHint")} checked={prefs.handsFree} onChange={(v) => setPref("handsFree", v)} />
          </div>
          <h3 className="label-mono mt-4 text-muted-foreground">{t("voiceEngine")}</h3>
          <div className="mt-2">
            <ChoiceGrid
              options={[
                { value: "auto" as const, label: t("engineAuto"), sub: sarvam ? t("engineCloudReady") : t("engineBrowserSub") },
                { value: "cloud" as const, label: t("engineCloud"), sub: sarvam ? t("engineCloudReady") : t("engineSarvamNoKey") },
                { value: "browser" as const, label: t("engineBrowser"), sub: t("engineBrowserSub") },
              ]}
              value={prefs.voiceProvider}
              onChange={(v) => setPref("voiceProvider", v)}
            />
          </div>
          {prefs.voiceProvider === "cloud" && sarvam === false && <p className="mt-2 text-sm text-muted-foreground">{t("voiceEngineBrowser")}</p>}
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-foreground/80">{t("settingsAccess")}</h2>
          <div className="mt-1 divide-y">
            <Toggle label={t("prefLargeText")} hint={t("prefLargeTextHint")} checked={prefs.largeText} onChange={(v) => setPref("largeText", v)} />
            <Toggle label={t("prefContrast")} hint={t("prefContrastHint")} checked={prefs.highContrast} onChange={(v) => setPref("highContrast", v)} />
            <Toggle label={t("prefSpeak")} hint={t("prefSpeakHint")} checked={prefs.speakBack} onChange={(v) => setPref("speakBack", v)} />
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground/80">{t("settingsData")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("dataNote")}</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button variant="ghost" icon="download" onClick={exportData}>
              {t("exportData")}
            </Button>
            <Button variant="ghost" icon="trash" className="text-destructive" onClick={() => setConfirmClear(true)}>
              {t("clearData")}
            </Button>
          </div>
          {notice && <p className="mt-3 text-sm font-semibold text-leaf" role="status">{notice}</p>}
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground/80">{t("aboutTitle")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("aboutBody")}</p>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title={t("clearDataTitle")}
        body={t("clearDataBody")}
        confirmLabel={t("clearData")}
        cancelLabel={t("cancel")}
        danger
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          clearAll();
          clearProfile();
          setConfirmClear(false);
          setNotice(t("dataCleared"));
          toast.success(t("dataCleared"));
        }}
      />
    </>
  );
}
