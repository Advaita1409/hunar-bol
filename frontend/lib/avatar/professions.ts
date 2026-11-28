// Profession registry. Each profession says which outfits, headwear, gear and accessories make sense
// and what a fresh avatar starts with. Add a profession by calling registerProfession(); nothing
// else in the app needs to change.

import type { Accessory, Equipment, Headwear, Outfit, ProfessionId } from "@/lib/avatar/types";

export type ProfessionDef = {
  id: ProfessionId;
  /** i18n key for the profession name */
  label: string;
  /** Short spoken/written label in English, used where a translation is missing */
  english: string;
  outfits: Outfit[];
  headwear: Headwear[];
  equipment: Equipment[];
  accessories: Accessory[];
  defaults: {
    outfit: Outfit;
    primary: string;
    accent: string;
    headwear: Headwear;
    headwearColor: string;
    equipment: Equipment;
    accessories: Accessory[];
  };
  /** Swatch used in lists and the profession picker */
  swatch: string;
};

const registry = new Map<string, ProfessionDef>();

export function registerProfession(def: ProfessionDef) {
  registry.set(def.id, def);
}

export function getProfession(id: ProfessionId): ProfessionDef {
  return registry.get(id) ?? registry.get("construction")!;
}

export function listProfessions(): ProfessionDef[] {
  return [...registry.values()];
}

const COMMON_ACC: Accessory[] = ["gamchha", "glasses", "watch"];

registerProfession({
  id: "plumber",
  label: "profPlumber",
  english: "Plumber",
  outfits: ["overalls", "coverall", "polo"],
  headwear: ["cap", "none", "bandana"],
  equipment: ["pipewrench", "spanner", "none"],
  accessories: [...COMMON_ACC, "toolbelt", "gloves"],
  defaults: { outfit: "overalls", primary: "#1F4E8C", accent: "#F1EEE4", headwear: "cap", headwearColor: "#C2471F", equipment: "pipewrench", accessories: ["toolbelt"] },
  swatch: "#1F4E8C",
});

registerProfession({
  id: "electrician",
  label: "profElectrician",
  english: "Electrician",
  outfits: ["vest", "polo", "coverall"],
  headwear: ["hardhat", "cap", "none"],
  equipment: ["tester", "screwdriver", "multimeter", "none"],
  accessories: [...COMMON_ACC, "gloves", "toolbelt", "pencil"],
  defaults: { outfit: "vest", primary: "#3A3D44", accent: "#E0A11B", headwear: "hardhat", headwearColor: "#F1EEE4", equipment: "tester", accessories: ["gloves"] },
  swatch: "#E0A11B",
});

registerProfession({
  id: "carpenter",
  label: "profCarpenter",
  english: "Carpenter",
  outfits: ["apron", "kurta", "polo"],
  headwear: ["none", "cap", "bandana"],
  equipment: ["hammer", "saw", "none"],
  accessories: [...COMMON_ACC, "pencil", "toolbelt"],
  defaults: { outfit: "apron", primary: "#F1EEE4", accent: "#7A4B2A", headwear: "none", headwearColor: "#3A3D44", equipment: "hammer", accessories: ["pencil", "gamchha"] },
  swatch: "#7A4B2A",
});

registerProfession({
  id: "mechanic",
  label: "profMechanic",
  english: "Mechanic",
  outfits: ["coverall", "overalls", "polo"],
  headwear: ["cap", "none", "beanie"],
  equipment: ["spanner", "screwdriver", "none"],
  accessories: [...COMMON_ACC, "gloves", "toolbelt"],
  defaults: { outfit: "coverall", primary: "#3A3D44", accent: "#C2471F", headwear: "cap", headwearColor: "#3A3D44", equipment: "spanner", accessories: ["gloves"] },
  swatch: "#3A3D44",
});

registerProfession({
  id: "painter",
  label: "profPainter",
  english: "Painter",
  outfits: ["overalls", "kurta", "polo"],
  headwear: ["cap", "bandana", "none"],
  equipment: ["roller", "brush", "none"],
  accessories: [...COMMON_ACC, "gloves"],
  defaults: { outfit: "overalls", primary: "#F1EEE4", accent: "#2B7A8C", headwear: "cap", headwearColor: "#F1EEE4", equipment: "roller", accessories: [] },
  swatch: "#2B7A8C",
});

registerProfession({
  id: "technician",
  label: "profTechnician",
  english: "Technician",
  outfits: ["polo", "coverall", "vest"],
  headwear: ["none", "cap"],
  equipment: ["multimeter", "screwdriver", "none"],
  accessories: [...COMMON_ACC, "lanyard", "earmuffs"],
  defaults: { outfit: "polo", primary: "#2B7A8C", accent: "#F1EEE4", headwear: "none", headwearColor: "#3A3D44", equipment: "multimeter", accessories: ["lanyard", "watch"] },
  swatch: "#2B7A8C",
});

registerProfession({
  id: "construction",
  label: "profConstruction",
  english: "Construction worker",
  outfits: ["vest", "kurta", "overalls"],
  headwear: ["hardhat", "bandana", "none"],
  equipment: ["trowel", "shovel", "hammer", "none"],
  accessories: [...COMMON_ACC, "gloves", "earmuffs", "toolbelt"],
  defaults: { outfit: "vest", primary: "#5A6E2B", accent: "#E0A11B", headwear: "hardhat", headwearColor: "#E0A11B", equipment: "trowel", accessories: ["gamchha", "gloves"] },
  swatch: "#E0A11B",
});
