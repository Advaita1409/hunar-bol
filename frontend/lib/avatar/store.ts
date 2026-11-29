// Saved avatars live on the phone. One is "active": it is the worker's identity across the app.

import { getProfession } from "@/lib/avatar/professions";
import { HAIR_COLORS, SKIN_TONES } from "@/lib/avatar/options";
import type { AvatarConfig, ProfessionId } from "@/lib/avatar/types";
import { enqueue } from "@/lib/sync";

const KEY = "hunarbol.avatars.v1";
const ACTIVE_KEY = "hunarbol.avatar.active.v1";
const listeners = new Set<() => void>();

export function onAvatarsChange(cb: () => void) {
  listeners.add(cb);
  // Also refresh when the server's copy arrives during a sync.
  const fromSync = () => cb();
  if (typeof window !== "undefined") window.addEventListener("hunarbol:avatars", fromSync);
  return () => {
    listeners.delete(cb);
    if (typeof window !== "undefined") window.removeEventListener("hunarbol:avatars", fromSync);
  };
}
const emit = () => listeners.forEach((cb) => cb());

const now = () => new Date().toISOString();

/** A fresh avatar dressed for a profession. Appearance starts neutral; the worker makes it theirs. */
export function newAvatar(profession: ProfessionId = "construction", name = ""): AvatarConfig {
  const p = getProfession(profession);
  return {
    id: crypto.randomUUID(),
    name,
    profession: p.id,
    skin: SKIN_TONES[3],
    hair: { style: "crop", color: HAIR_COLORS[0] },
    face: { eyes: "round", brows: "straight", facialHair: "none" },
    outfit: { kind: p.defaults.outfit, primary: p.defaults.primary, accent: p.defaults.accent },
    headwear: { kind: p.defaults.headwear, color: p.defaults.headwearColor },
    equipment: p.defaults.equipment,
    accessories: [...p.defaults.accessories],
    traits: [],
    expression: "grin",
    pose: "hold",
    createdAt: now(),
    updatedAt: now(),
  };
}

/** Switching profession re-dresses the avatar but keeps the person (face, skin, hair, name, traits). */
export function changeProfession(a: AvatarConfig, profession: ProfessionId): AvatarConfig {
  const p = getProfession(profession);
  return {
    ...a,
    profession: p.id,
    outfit: { kind: p.defaults.outfit, primary: p.defaults.primary, accent: p.defaults.accent },
    headwear: { kind: p.defaults.headwear, color: p.defaults.headwearColor },
    equipment: p.defaults.equipment,
    accessories: [...new Set([...a.accessories.filter((x) => p.accessories.includes(x)), ...p.defaults.accessories])],
  };
}

/** Back to the profession's starting look, keeping only the name. */
export function resetAvatar(a: AvatarConfig): AvatarConfig {
  return { ...newAvatar(a.profession, a.name), id: a.id, createdAt: a.createdAt };
}

/** Fills any missing part from the profession's defaults, so a partial or older save always draws. */
export function normaliseAvatar(raw: unknown): AvatarConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Partial<AvatarConfig>;
  const base = newAvatar(c.profession ?? "construction", c.name ?? "");
  return {
    ...base,
    ...c,
    id: c.id ?? base.id,
    hair: { ...base.hair, ...c.hair },
    face: { ...base.face, ...c.face },
    outfit: { ...base.outfit, ...c.outfit },
    headwear: { ...base.headwear, ...c.headwear },
    accessories: Array.isArray(c.accessories) ? c.accessories : base.accessories,
    traits: Array.isArray(c.traits) ? c.traits : base.traits,
  };
}

export function loadAvatars(): AvatarConfig[] {
  if (typeof window === "undefined") return [];
  try {
    const list = JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as unknown[];
    return list.map(normaliseAvatar).filter((a): a is AvatarConfig => a !== null);
  } catch {
    return [];
  }
}

function write(list: AvatarConfig[]) {
  window.localStorage.setItem(KEY, JSON.stringify(list));
  emit();
}

export function activeAvatarId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_KEY);
}

export function loadActiveAvatar(): AvatarConfig | null {
  const list = loadAvatars();
  const id = activeAvatarId();
  return list.find((a) => a.id === id) ?? list[0] ?? null;
}

export function setActiveAvatar(id: string) {
  window.localStorage.setItem(ACTIVE_KEY, id);
  emit();
  enqueue({ kind: "avatarActive", id });
}

export function saveAvatar(a: AvatarConfig, makeActive = true): AvatarConfig {
  const saved = { ...a, updatedAt: now() };
  const list = loadAvatars();
  const i = list.findIndex((x) => x.id === a.id);
  if (i >= 0) list[i] = saved;
  else list.unshift(saved);
  const active = makeActive || !activeAvatarId();
  if (active) window.localStorage.setItem(ACTIVE_KEY, saved.id);
  write(list);
  enqueue({ kind: "avatarSave", avatar: saved, active });
  return saved;
}

export function duplicateAvatar(a: AvatarConfig, copySuffix: string): AvatarConfig {
  const copy: AvatarConfig = { ...structuredClone(a), id: crypto.randomUUID(), name: `${a.name || "Avatar"} ${copySuffix}`.trim(), createdAt: now(), updatedAt: now() };
  write([copy, ...loadAvatars()]);
  enqueue({ kind: "avatarSave", avatar: copy, active: false });
  return copy;
}

export function deleteAvatar(id: string) {
  const list = loadAvatars().filter((a) => a.id !== id);
  if (activeAvatarId() === id) {
    if (list[0]) window.localStorage.setItem(ACTIVE_KEY, list[0].id);
    else window.localStorage.removeItem(ACTIVE_KEY);
  }
  write(list);
  enqueue({ kind: "avatarDelete", id });
}
