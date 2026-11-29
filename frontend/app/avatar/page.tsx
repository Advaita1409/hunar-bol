"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Plus, RotateCcw, Save, Trash2, UserRoundCheck } from "lucide-react";
import { toast } from "sonner";
import { AvatarSilhouette, AvatarStage } from "@/components/avatar/AvatarStage";
import { Group, Options, Swatches, Toggles } from "@/components/avatar/controls";
import { ConfirmDialog } from "@/components/Overlay";
import { useI18n, type Key } from "@/lib/i18n";
import {
  ACCESSORIES,
  BROWS,
  CLOTH_COLORS,
  EXPRESSIONS,
  EYES,
  FACIAL_HAIR,
  HAIR_COLORS,
  HAIR_STYLES,
  MAX_TRAITS,
  POSES,
  SKIN_TONES,
  TRAITS,
  TRAIT_MOOD,
} from "@/lib/avatar/options";
import { getProfession, listProfessions } from "@/lib/avatar/professions";
import {
  activeAvatarId,
  changeProfession,
  deleteAvatar,
  duplicateAvatar,
  loadAvatars,
  newAvatar,
  onAvatarsChange,
  resetAvatar,
  saveAvatar,
  setActiveAvatar,
} from "@/lib/avatar/store";
import type { Angle, AvatarConfig, Trait } from "@/lib/avatar/types";
import { cn } from "@/lib/utils";

type Tab = "profession" | "look" | "face" | "outfit" | "gear" | "persona";
const TABS: { id: Tab; label: Key }[] = [
  { id: "profession", label: "tabProfession" },
  { id: "look", label: "tabLook" },
  { id: "face", label: "tabFace" },
  { id: "outfit", label: "tabOutfit" },
  { id: "gear", label: "tabGear" },
  { id: "persona", label: "tabPersona" },
];
const ANGLES: Angle[] = ["front", "three", "side", "back"];

export default function AvatarStudio() {
  const { t } = useI18n();
  const tk = (k: string) => t(k as Key);
  const [list, setList] = useState<AvatarConfig[]>([]);
  const [activeId, setActiveIdState] = useState<string | null>(null);
  const [draft, setDraft] = useState<AvatarConfig | null>(null);
  const [savedJson, setSavedJson] = useState("");
  const [tab, setTab] = useState<Tab>("profession");
  const [angle, setAngle] = useState<Angle>("front");
  const [framing, setFraming] = useState<"portrait" | "full">("portrait");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const capture = useRef<(() => string | null) | null>(null);

  // Load the saved avatars, open the active one (or start a fresh one).
  useEffect(() => {
    const read = () => {
      setList(loadAvatars());
      setActiveIdState(activeAvatarId());
    };
    read();
    const all = loadAvatars();
    const current = all.find((a) => a.id === activeAvatarId()) ?? all[0];
    const start = current ?? newAvatar("construction");
    setDraft(start);
    setSavedJson(current ? JSON.stringify(current) : "");
    const off = onAvatarsChange(read);
    return () => {
      off();
    };
  }, []);

  const dirty = useMemo(() => draft !== null && JSON.stringify({ ...draft, thumbnail: undefined, updatedAt: "" }) !== (savedJson ? JSON.stringify({ ...JSON.parse(savedJson), thumbnail: undefined, updatedAt: "" }) : "__new__"), [draft, savedJson]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (!draft) return null;
  const a = draft;
  const prof = getProfession(a.profession);
  const set = (patch: Partial<AvatarConfig>) => setDraft({ ...a, ...patch });

  function open(x: AvatarConfig) {
    setDraft(x);
    setSavedJson(JSON.stringify(x));
  }

  function save() {
    try {
      const thumb = capture.current?.() ?? a.thumbnail;
      const saved = saveAvatar({ ...a, name: a.name.trim(), thumbnail: thumb ?? undefined });
      open(saved);
      toast.success(t("avSaved"));
    } catch {
      toast.error(t("avSaveFailed"));
    }
  }

  function toggleTraits(next: Trait[]) {
    const added = next.find((x) => !a.traits.includes(x));
    const mood = added ? TRAIT_MOOD[added] : undefined;
    set({ traits: next, ...(mood ?? {}) });
  }

  const describe = `${a.name || t("avNoneYet")}, ${tk(prof.label)}`;

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[minmax(0,1fr)_auto] 2xl:grid-cols-[220px_minmax(0,1fr)_400px] 2xl:grid-rows-1">
      {/* ── Your avatars ── */}
      <aside className="order-3 border-t border-border bg-card lg:col-start-1 lg:row-start-2 2xl:row-start-1 2xl:border-r 2xl:border-t-0" aria-label={t("avCrew")}>
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <h2 className="label-mono text-muted-foreground">{t("avCrew")}</h2>
          <button
            type="button"
            onClick={() => open(newAvatar(a.profession))}
            className="flex h-9 items-center gap-1 rounded-md border border-border px-2.5 text-sm font-medium hover:border-foreground/40"
          >
            <Plus className="size-4" aria-hidden />
            {t("avNew")}
          </button>
        </div>
        <ul className="flex gap-2 overflow-x-auto px-4 pb-4 2xl:flex-col 2xl:overflow-visible">
          {list.length === 0 && <li className="py-2 text-sm text-muted-foreground">{t("avNoneYetSub")}</li>}
          {list.map((x) => {
            const isOpen = x.id === a.id;
            return (
              <li key={x.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => open(x)}
                  aria-current={isOpen}
                  className={cn(
                    "flex w-44 items-center gap-3 rounded-md border p-2 text-left transition-colors 2xl:w-full",
                    isOpen ? "border-foreground bg-background" : "border-transparent hover:bg-background",
                  )}
                >
                  <span className="studio grid size-12 shrink-0 place-items-center overflow-hidden rounded border border-border">
                    {x.thumbnail ? <img src={x.thumbnail} alt="" className="size-full object-cover" /> : <AvatarSilhouette a={x} className="h-10" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{x.name || "—"}</span>
                    <span className="label-mono block truncate text-muted-foreground">{tk(getProfession(x.profession).label)}</span>
                    {x.id === activeId && <span className="label-mono mt-0.5 inline-block rounded-sm bg-saffron px-1 text-foreground">{t("avActive")}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* ── Stage ── */}
      <section className="studio relative order-1 flex min-h-[56vh] flex-col lg:col-start-1 lg:row-start-1 lg:min-h-0 2xl:col-start-2">
        <div className="flex items-start justify-between gap-3 p-4 md:p-6">
          <div className="min-w-0 flex-1">
            <label htmlFor="av-name" className="label-mono text-muted-foreground">
              {t("avName")}
            </label>
            <input
              id="av-name"
              value={a.name}
              onChange={(e) => set({ name: e.target.value.slice(0, 40) })}
              placeholder={t("avNamePh")}
              className="font-display mt-1 w-full bg-transparent text-3xl font-extrabold tracking-tight text-foreground outline-none placeholder:text-foreground/25 focus-visible:underline md:text-4xl"
            />
            <p className="label-mono mt-1 text-leaf">
              {tk(prof.label)} · {a.traits.map((x) => tk(`trait_${x}`)).join(" · ") || tk(`expr_${a.expression}`)}
            </p>
          </div>
          {dirty && <span className="label-mono shrink-0 rounded-sm bg-signal px-2 py-1 text-foreground">{t("avUnsaved")}</span>}
        </div>

        <div className="relative min-h-[300px] flex-1">
          <AvatarStage avatar={a} angle={angle} framing={framing} interactive capture={capture} label={describe} className="absolute inset-0" />
          <span className="label-mono pointer-events-none absolute bottom-2 left-4 text-muted-foreground">{t("avDrag")}</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/70 p-3 md:p-4">
          <div className="flex flex-wrap gap-2"><div className="flex rounded-md border border-border bg-card p-0.5" role="radiogroup" aria-label={t("avView")}>
            {ANGLES.map((x) => (
              <button
                key={x}
                type="button"
                role="radio"
                aria-checked={angle === x}
                onClick={() => setAngle(x)}
                className={cn("label-mono h-9 min-w-12 rounded px-3 transition-colors", angle === x ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
              >
                {tk(`angle_${x}`)}
              </button>
            ))}
          </div>
          <div className="flex rounded-md border border-border bg-card p-0.5" role="radiogroup" aria-label={t("avFraming")}>
            {(["portrait", "full"] as const).map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={framing === f}
                onClick={() => setFraming(f)}
                className={cn("label-mono h-9 rounded px-3 transition-colors", framing === f ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
              >
                {t(f === "portrait" ? "framePortrait" : "frameFull")}
              </button>
            ))}
          </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft(resetAvatar(a))}
              className="flex h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-sm font-medium hover:border-foreground/40"
            >
              <RotateCcw className="size-4" aria-hidden />
              <span className="sr-only sm:not-sr-only">{t("avReset")}</span>
            </button>
            {savedJson && (
              <button
                type="button"
                onClick={() => open(duplicateAvatar(a, t("avCopy")))}
                className="flex h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-sm font-medium hover:border-foreground/40"
              >
                <Copy className="size-4" aria-hidden />
                <span className="sr-only sm:not-sr-only">{t("avDuplicate")}</span>
              </button>
            )}
            <button
              type="button"
              onClick={save}
              className="key-3d flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md bg-saffron px-4 text-sm font-bold text-foreground [--key-edge:oklch(0.55_0.12_122)]"
            >
              <Save className="size-4" aria-hidden />
              {t("avSave")}
            </button>
          </div>
        </div>
      </section>

      {/* ── Customisation ── */}
      <section className="order-2 flex flex-col border-border bg-card lg:sticky lg:top-16 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-4rem)] lg:border-l 2xl:col-start-3 2xl:row-span-1" aria-label={t("avEdit")}>
        <div className="flex overflow-x-auto border-b border-border" role="tablist" aria-label={t("avEdit")}>
          {TABS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={tab === x.id}
              onClick={() => setTab(x.id)}
              className={cn(
                "h-12 shrink-0 border-b-2 px-4 text-sm font-semibold transition-colors",
                tab === x.id ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t(x.label)}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-5" role="tabpanel">
          {tab === "profession" && (
            <ol className="grid gap-1.5" aria-label={t("tabProfession")}>
              {listProfessions().map((p, i) => {
                const on = p.id === a.profession;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setDraft(changeProfession(a, p.id))}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-md border px-3 py-3 text-left transition-colors",
                        on ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40",
                      )}
                    >
                      <span className={cn("label-mono w-6", on ? "text-saffron" : "text-muted-foreground")}>{String(i + 1).padStart(2, "0")}</span>
                      <span className="size-3 rounded-sm" style={{ backgroundColor: p.swatch }} aria-hidden />
                      <span className="font-display text-lg font-bold">{tk(p.label)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {tab === "look" && (
            <>
              <Group label={t("avSkin")}>
                <Swatches colors={SKIN_TONES} value={a.skin} onChange={(skin) => set({ skin })} label={t("avSkin")} />
              </Group>
              <Group label={t("avHair")}>
                <Options options={HAIR_STYLES} value={a.hair.style} onChange={(style) => set({ hair: { ...a.hair, style } })} label={t("avHair")} render={(v) => tk(`hair_${v}`)} />
              </Group>
              <Group label={t("avHairColor")}>
                <Swatches colors={HAIR_COLORS} value={a.hair.color} onChange={(color) => set({ hair: { ...a.hair, color } })} label={t("avHairColor")} />
              </Group>
            </>
          )}

          {tab === "face" && (
            <>
              <Group label={t("avExpression")}>
                <Options options={EXPRESSIONS} value={a.expression} onChange={(expression) => set({ expression })} label={t("avExpression")} render={(v) => tk(`expr_${v}`)} />
              </Group>
              <Group label={t("avEyes")}>
                <Options options={EYES} value={a.face.eyes} onChange={(eyes) => set({ face: { ...a.face, eyes } })} label={t("avEyes")} render={(v) => tk(`eyes_${v}`)} />
              </Group>
              <Group label={t("avBrows")}>
                <Options options={BROWS} value={a.face.brows} onChange={(brows) => set({ face: { ...a.face, brows } })} label={t("avBrows")} render={(v) => tk(`brows_${v}`)} />
              </Group>
              <Group label={t("avFacialHair")}>
                <Options options={FACIAL_HAIR} value={a.face.facialHair} onChange={(facialHair) => set({ face: { ...a.face, facialHair } })} label={t("avFacialHair")} render={(v) => tk(`fh_${v}`)} />
              </Group>
            </>
          )}

          {tab === "outfit" && (
            <>
              <Group label={t("avOutfit")}>
                <Options options={prof.outfits} value={a.outfit.kind} onChange={(kind) => set({ outfit: { ...a.outfit, kind } })} label={t("avOutfit")} render={(v) => tk(`out_${v}`)} />
              </Group>
              <Group label={t("avMainColor")}>
                <Swatches colors={CLOTH_COLORS} value={a.outfit.primary} onChange={(primary) => set({ outfit: { ...a.outfit, primary } })} label={t("avMainColor")} />
              </Group>
              <Group label={t("avAccentColor")}>
                <Swatches colors={CLOTH_COLORS} value={a.outfit.accent} onChange={(accent) => set({ outfit: { ...a.outfit, accent } })} label={t("avAccentColor")} />
              </Group>
              <Group label={t("avHeadwear")}>
                <Options options={prof.headwear} value={a.headwear.kind} onChange={(kind) => set({ headwear: { ...a.headwear, kind } })} label={t("avHeadwear")} render={(v) => tk(`hw_${v}`)} />
              </Group>
              {a.headwear.kind !== "none" && (
                <Group label={t("avHeadColor")}>
                  <Swatches colors={CLOTH_COLORS} value={a.headwear.color} onChange={(color) => set({ headwear: { ...a.headwear, color } })} label={t("avHeadColor")} />
                </Group>
              )}
            </>
          )}

          {tab === "gear" && (
            <>
              <Group label={t("avTool")}>
                <Options options={prof.equipment} value={a.equipment} onChange={(equipment) => set({ equipment, pose: equipment !== "none" && (a.pose === "crossed" || a.pose === "hips") ? "hold" : a.pose })} label={t("avTool")} render={(v) => tk(`eq_${v}`)} />
              </Group>
              <Group label={t("avAccessories")}>
                <Toggles options={prof.accessories.filter((x) => ACCESSORIES.includes(x))} value={a.accessories} onChange={(accessories) => set({ accessories })} label={t("avAccessories")} render={(v) => tk(`acc_${v}`)} />
              </Group>
            </>
          )}

          {tab === "persona" && (
            <>
              <Group label={t("avTraits")} hint={`${a.traits.length}/${MAX_TRAITS}`}>
                <Toggles options={TRAITS} value={a.traits} onChange={toggleTraits} label={t("avTraits")} render={(v) => tk(`trait_${v}`)} max={MAX_TRAITS} />
              </Group>
              <Group label={t("avPose")}>
                <Options options={POSES} value={a.pose} onChange={(pose) => set({ pose })} label={t("avPose")} render={(v) => tk(`pose_${v}`)} />
              </Group>
              <Group label={t("avExpression")}>
                <Options options={EXPRESSIONS} value={a.expression} onChange={(expression) => set({ expression })} label={t("avExpression")} render={(v) => tk(`expr_${v}`)} />
              </Group>
            </>
          )}
        </div>

        {savedJson && (
          <div className="flex gap-2 border-t border-border p-3">
            <button
              type="button"
              disabled={a.id === activeId}
              onClick={() => setActiveAvatar(a.id)}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md border border-border text-sm font-semibold disabled:opacity-40"
            >
              <UserRoundCheck className="size-4" aria-hidden />
              {t("avUseThis")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-semibold text-destructive"
              aria-label={t("avDelete")}
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title={t("avDelete")}
        body={t("avDeleteBody")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        danger
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          deleteAvatar(a.id);
          setConfirmDelete(false);
          const rest = loadAvatars();
          if (rest[0]) open(rest[0]);
          else {
            setDraft(newAvatar(a.profession));
            setSavedJson("");
          }
        }}
      />
    </div>
  );
}
