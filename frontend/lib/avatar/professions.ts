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
  defaults: { outfit: "overalls", primary: "#1E40AF", accent: "#FFFFFF", headwear: "cap", headwearColor: "#60A5FA", equipment: "pipewrench", accessories: ["toolbelt"] },
  swatch: "#1E40AF",
});

registerProfession({
  id: "electrician",
  label: "profElectrician",
  english: "Electrician",
  outfits: ["vest", "polo", "coverall"],
  headwear: ["hardhat", "cap", "none"],
  equipment: ["tester", "screwdriver", "multimeter", "none"],
  accessories: [...COMMON_ACC, "gloves", "toolbelt", "pencil"],
  defaults: { outfit: "vest", primary: "#1E293B", accent: "#3B82F6", headwear: "hardhat", headwearColor: "#FFFFFF", equipment: "tester", accessories: ["gloves"] },
  swatch: "#3B82F6",
});

registerProfession({
  id: "carpenter",
  label: "profCarpenter",
  english: "Carpenter",
  outfits: ["apron", "kurta", "polo"],
  headwear: ["none", "cap", "bandana"],
  equipment: ["hammer", "saw", "none"],
  accessories: [...COMMON_ACC, "pencil", "toolbelt"],
  defaults: { outfit: "apron", primary: "#FFFFFF", accent: "#2563EB", headwear: "none", headwearColor: "#1E293B", equipment: "hammer", accessories: ["pencil", "gamchha"] },
  swatch: "#2563EB",
});

registerProfession({
  id: "mechanic",
  label: "profMechanic",
  english: "Mechanic",
  outfits: ["coverall", "overalls", "polo"],
  headwear: ["cap", "none", "beanie"],
  equipment: ["spanner", "screwdriver", "none"],
  accessories: [...COMMON_ACC, "gloves", "toolbelt"],
  defaults: { outfit: "coverall", primary: "#1E293B", accent: "#60A5FA", headwear: "cap", headwearColor: "#1E293B", equipment: "spanner", accessories: ["gloves"] },
  swatch: "#1E293B",
});

registerProfession({
  id: "painter",
  label: "profPainter",
  english: "Painter",
  outfits: ["overalls", "kurta", "polo"],
  headwear: ["cap", "bandana", "none"],
  equipment: ["roller", "brush", "none"],
  accessories: [...COMMON_ACC, "gloves"],
  defaults: { outfit: "overalls", primary: "#FFFFFF", accent: "#2563EB", headwear: "cap", headwearColor: "#FFFFFF", equipment: "roller", accessories: [] },
  swatch: "#2563EB",
});

registerProfession({
  id: "technician",
  label: "profTechnician",
  english: "Technician",
  outfits: ["polo", "coverall", "vest"],
  headwear: ["none", "cap"],
  equipment: ["multimeter", "screwdriver", "none"],
  accessories: [...COMMON_ACC, "lanyard", "earmuffs"],
  defaults: { outfit: "polo", primary: "#2563EB", accent: "#FFFFFF", headwear: "none", headwearColor: "#1E293B", equipment: "multimeter", accessories: ["lanyard", "watch"] },
  swatch: "#2563EB",
});

registerProfession({
  id: "construction",
  label: "profConstruction",
  english: "Construction worker",
  outfits: ["vest", "kurta", "overalls"],
  headwear: ["hardhat", "bandana", "none"],
  equipment: ["trowel", "shovel", "hammer", "none"],
  accessories: [...COMMON_ACC, "gloves", "earmuffs", "toolbelt"],
  defaults: { outfit: "vest", primary: "#1E3A8A", accent: "#3B82F6", headwear: "hardhat", headwearColor: "#3B82F6", equipment: "trowel", accessories: ["gamchha", "gloves"] },
  swatch: "#3B82F6",
});
