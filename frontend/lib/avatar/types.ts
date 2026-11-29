// The avatar is described entirely by data. The 3D engine (components/avatar) only reads this
// shape, so new professions, outfits or gear can be added without touching the renderer's API.

export type ProfessionId = "plumber" | "electrician" | "carpenter" | "mechanic" | "painter" | "technician" | "construction" | (string & {});

export type HairStyle = "crop" | "sidepart" | "curly" | "long" | "bun" | "ponytail" | "braid" | "buzz" | "bald";
export type FacialHair = "none" | "stubble" | "mustache" | "beard";
export type EyeShape = "round" | "almond" | "sleepy";
export type BrowShape = "straight" | "arched" | "thick";
export type Expression = "smile" | "grin" | "focused" | "calm" | "surprised" | "wink";
export type Pose = "idle" | "wave" | "thumbs" | "hold" | "crossed" | "hips";
export type Headwear = "none" | "cap" | "hardhat" | "beanie" | "bandana";
export type Outfit = "overalls" | "vest" | "apron" | "coverall" | "polo" | "kurta";
export type Equipment =
  | "none"
  | "pipewrench"
  | "screwdriver"
  | "tester"
  | "hammer"
  | "saw"
  | "spanner"
  | "roller"
  | "brush"
  | "multimeter"
  | "trowel"
  | "shovel";
export type Accessory = "glasses" | "gamchha" | "toolbelt" | "gloves" | "pencil" | "earmuffs" | "watch" | "lanyard";
export type Trait = "reliable" | "fast" | "careful" | "friendly" | "expert" | "punctual" | "creative" | "calm";
export type Angle = "front" | "three" | "side" | "back";

export type AvatarConfig = {
  id: string;
  name: string;
  profession: ProfessionId;
  skin: string; // hex
  hair: { style: HairStyle; color: string };
  face: { eyes: EyeShape; brows: BrowShape; facialHair: FacialHair };
  outfit: { kind: Outfit; primary: string; accent: string };
  headwear: { kind: Headwear; color: string };
  equipment: Equipment;
  accessories: Accessory[];
  traits: Trait[]; // up to 3
  expression: Expression;
  pose: Pose;
  thumbnail?: string; // small rendered image for lists
  createdAt: string;
  updatedAt: string;
};
