import type { Accessory, BrowShape, EyeShape, Expression, FacialHair, HairStyle, Pose, Trait } from "@/lib/avatar/types";

// Skin tones span the range of people who use the app. Ordered light to deep; none is the "default".
export const SKIN_TONES = ["#F3D3B5", "#E8BE98", "#D9A47A", "#C68A5E", "#A86F45", "#8A5534", "#6B3F25", "#4E2C19"];

export const HAIR_COLORS = ["#16120F", "#2E2016", "#4A2E1C", "#7A4B2A", "#8E3B1E", "#9C9A94", "#E7E3DA"];

export const CLOTH_COLORS = ["#1F4E8C", "#2E6B4F", "#C2471F", "#E0A11B", "#3A3D44", "#F1EEE4", "#7A2E3B", "#5A6E2B", "#2B7A8C", "#D9F84A"];

export const HAIR_STYLES: HairStyle[] = ["crop", "sidepart", "curly", "long", "buzz", "bun", "ponytail", "braid", "bald"];
export const EYES: EyeShape[] = ["round", "almond", "sleepy"];
export const BROWS: BrowShape[] = ["straight", "arched", "thick"];
export const FACIAL_HAIR: FacialHair[] = ["none", "stubble", "mustache", "beard"];
export const EXPRESSIONS: Expression[] = ["smile", "grin", "calm", "focused", "surprised", "wink"];
export const POSES: Pose[] = ["idle", "hold", "wave", "thumbs", "crossed", "hips"];
export const ACCESSORIES: Accessory[] = ["gamchha", "toolbelt", "gloves", "glasses", "pencil", "earmuffs", "watch", "lanyard"];
export const TRAITS: Trait[] = ["reliable", "fast", "careful", "friendly", "expert", "punctual", "creative", "calm"];
export const MAX_TRAITS = 3;

/** A personality nudges the default face and stance, so a "calm" worker does not grin by default. */
export const TRAIT_MOOD: Partial<Record<Trait, { expression: Expression; pose: Pose }>> = {
  friendly: { expression: "grin", pose: "wave" },
  calm: { expression: "calm", pose: "idle" },
  careful: { expression: "focused", pose: "hold" },
  expert: { expression: "smile", pose: "crossed" },
  fast: { expression: "grin", pose: "thumbs" },
  creative: { expression: "wink", pose: "hips" },
};
