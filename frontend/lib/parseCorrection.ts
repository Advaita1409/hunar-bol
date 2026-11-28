// While a confirm card is open, what the worker says next is a yes, a no, or a fix to one field:
//   "haan" / "sahi hai" / "save karo"          → yes
//   "nahi" / "cancel" / "radd karo"             → no
//   "rupaye nau sau" / "amount nau sau"         → amount = 900
//   "aath sau nahi, nau sau"                     → amount = 900 (the old value is named first)
//   "das ghante"                                 → hours = 10
//   "site Rohini" / "Dwarka nahi Rohini"         → site = Rohini
//   "thekedaar Gupta ji" / "Gupta ji"            → employer = Gupta

import { normalise, readAmount, replaceWords } from "@/lib/parse";

export type CorrectField = "employer" | "site" | "hours" | "amount";
export type Correction =
  | { action: "yes" }
  | { action: "no" }
  | { action: "set"; field: CorrectField; value: string }
  | { action: "none" };

const DEV: Record<string, string> = {
  "हाँ": "haan", "हां": "haan", "हा": "haan", "सही": "sahi", "ठीक": "theek", "नहीं": "nahi", "ना": "na",
  "रद्द": "radd", "जगह": "jagah", "पैसे": "paise",
};

// A short reply that starts with a yes/no word: "haan", "haan sahi hai", "ji haan save karo", "nahi radd karo".
const YES = /^(?:ji )?(haan|han|haa|ha|yes|ok|okay|sahi|theek|thik|save)(?: (?:ji|hai|sahi|haan|save|karo|kar do|theek|bilkul))*$/;
const NO = /^(nahi|nahin|na|no|cancel|radd|mat|galat)(?: (?:hai|karo|kar do|radd|cancel|nahi))*$/;

const title = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

function amountAfter(tokens: string[], from: number): number | null {
  return readAmount(tokens.slice(from).filter((t) => t !== "rupaye" && t !== "rupay"));
}

export function parseCorrection(raw: string, current: { site?: string; employer?: string }): Correction {
  const text = normalise(replaceWords(raw, DEV)).trim();
  if (!text) return { action: "none" };
  if (YES.test(text)) return { action: "yes" };
  if (NO.test(text)) return { action: "no" };

  // "X nahi, Y": keep only what comes after the last "nahi"/"not".
  const parts = text.split(/\b(?:nahi|nahin|not|galat)\b/);
  const said = parts[parts.length - 1].trim() || text;
  const tokens = said.split(" ").filter(Boolean);
  const all = text.split(" ").filter(Boolean);

  // Field named explicitly.
  const named = (words: string[]) => all.some((t) => words.includes(t));
  if (named(["ghante", "ghanta", "hours", "hour"])) {
    const i = tokens.findIndex((t) => ["ghante", "ghanta", "hours", "hour"].includes(t));
    const n = i > 0 ? readAmount(tokens.slice(Math.max(0, i - 2), i)) : amountAfter(tokens, 0);
    if (n !== null && n <= 24) return { action: "set", field: "hours", value: String(n) };
  }
  if (named(["rupaye", "rupay", "amount", "paise", "paisa", "mazdoori", "majdoori"])) {
    const n = amountAfter(tokens.filter((t) => !["amount", "paise", "paisa", "mazdoori", "majdoori"].includes(t)), 0);
    if (n !== null) return { action: "set", field: "amount", value: String(n) };
  }
  if (named(["site", "jagah", "place"])) {
    const v = tokens.filter((t) => !["site", "jagah", "place", "pe", "par", "hai"].includes(t)).join(" ");
    if (v) return { action: "set", field: "site", value: title(v) };
  }
  if (named(["thekedaar", "thekedar", "employer", "malik", "naam"]) || all.includes("ji")) {
    const v = tokens.filter((t) => !["thekedaar", "thekedar", "employer", "malik", "naam", "ji", "hai", "ka"].includes(t)).join(" ");
    if (v) return { action: "set", field: "employer", value: title(v) };
  }

  // A bare number is the amount ("nau sau"), unless it is small enough to be hours and says so.
  const n = readAmount(tokens);
  if (n !== null && tokens.every((t) => readAmount([t]) !== null || ["sau", "hazaar", "hazar"].includes(t))) {
    return { action: "set", field: "amount", value: String(n) };
  }

  // "Dwarka nahi Rohini": the first part matches the current site or employer.
  if (parts.length > 1) {
    const before = parts[0].trim();
    const v = title(said);
    if (current.site && before === current.site.toLowerCase()) return { action: "set", field: "site", value: v };
    if (current.employer && before === current.employer.toLowerCase()) return { action: "set", field: "employer", value: v };
  }
  return { action: "none" };
}
