// The worker's profile, kept on the phone and synced to the API like the work records.
import { enqueue } from "@/lib/sync";
export type Profile = {
  name: string;
  phone: string;
  city: string;
  skills: string;
  experience: string;
  dailyRate: string;
  langs: string;
};

export const EMPTY_PROFILE: Profile = { name: "", phone: "", city: "", skills: "", experience: "", dailyRate: "", langs: "" };

const KEY = "hunarbol.profile.v1";

export function loadProfile(): Profile {
  if (typeof window === "undefined") return EMPTY_PROFILE;
  try {
    return { ...EMPTY_PROFILE, ...(JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Profile>) };
  } catch {
    return EMPTY_PROFILE;
  }
}

export function saveProfile(p: Profile) {
  window.localStorage.setItem(KEY, JSON.stringify(p));
  enqueue({ kind: "profile", profile: p });
}

export function clearProfile() {
  window.localStorage.removeItem(KEY);
}
