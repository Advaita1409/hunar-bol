// Reads a spoken work profile, for example:
// "Main Ramesh, plumber hoon, bees saal ka experience hai, Dwarka aur Uttam Nagar mein kaam karta hoon,
//  roz ka aath sau rupaye, phone 98765 43210, Hindi aur Bhojpuri bolta hoon"
// Rule-based like lib/parse.ts, so it needs no AI key. Each field carries a confidence; anything
// under 0.7 is shown as "check again" before saving.

import { normalise, readAmount, replaceWords } from "@/lib/parse";
import type { Profile } from "@/lib/profile";

export type ProfileDraft = {
  fields: Partial<Profile>;
  confidence: Partial<Record<keyof Profile, number>>;
};

// Spoken trade words → the skill name shown on the work card.
const TRADES: [RegExp, string][] = [
  [/\b(plumber|plambar|nal ka kaam|nal)\b/, "Plumber"],
  [/\b(electrician|bijli ka kaam|bijli wala|wireman|bijli)\b/, "Electrician"],
  [/\b(raj mistri|rajmistri|mason|mistri|chinai)\b/, "Mason"],
  [/\b(painter|rang ka kaam|putai|rangai)\b/, "Painter"],
  [/\b(carpenter|badhai|barhai|lakdi ka kaam|furniture)\b/, "Carpenter"],
  [/\b(tile|tiles|tiling|marble)\b/, "Tiling"],
  [/\b(welder|welding)\b/, "Welder"],
  [/\b(helper|beldar|majdoor|mazdoor|labour)\b/, "Helper"],
  [/\b(driver)\b/, "Driver"],
  [/\b(pop|false ceiling)\b/, "POP / False ceiling"],
];

const LANGS: [RegExp, string][] = [
  [/\bhindi\b/, "Hindi"],
  [/\bbhojpuri\b/, "Bhojpuri"],
  [/\bmaithili\b/, "Maithili"],
  [/\bbengali|bangla\b/, "Bengali"],
  [/\bmarathi\b/, "Marathi"],
  [/\btamil\b/, "Tamil"],
  [/\btelugu\b/, "Telugu"],
  [/\bkannada\b/, "Kannada"],
  [/\bmalayalam\b/, "Malayalam"],
  [/\bgujarati\b/, "Gujarati"],
  [/\bpunjabi\b/, "Punjabi"],
  [/\bodia|oriya\b/, "Odia"],
  [/\bangrezi|english\b/, "English"],
  [/\burdu\b/, "Urdu"],
];

// Extra Devanagari words that appear in profiles (on top of lib/parse.ts's list).
const DEV: Record<string, string> = {
  "मैं": "main", "मेरा": "mera", "नाम": "naam", "हूँ": "hoon", "हूं": "hoon", "है": "hai", "साल": "saal",
  "अनुभव": "experience", "और": "aur", "करता": "karta", "करती": "karti", "प्लंबर": "plumber",
  "मिस्त्री": "mistri", "बिजली": "bijli", "पेंटर": "painter", "रोज़": "roz", "रोज": "roz", "फ़ोन": "phone",
  "फोन": "phone", "हिंदी": "hindi", "हिन्दी": "hindi", "भोजपुरी": "bhojpuri", "दिन": "din", "का": "ka",
};

const STOP = new Set([
  "hoon", "hu", "hai", "hain", "main", "mera", "meri", "naam", "aur", "ka", "ki", "ke", "se", "mein", "me",
  "kaam", "karta", "karti", "karte", "saal", "experience", "roz", "din", "rupaye", "phone", "number", "bolta",
  "bolti", "aata", "aati", "ji", "the", "i", "am", "my", "name", "is",
]);

const title = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export function parseProfile(raw: string): ProfileDraft {
  const pre = replaceWords(raw, DEV);
  const digits = raw.replace(/[^\d]/g, " ");
  const text = normalise(pre);
  const tokens = text.split(" ").filter(Boolean);
  const out: ProfileDraft = { fields: {}, confidence: {} };
  const set = (k: keyof Profile, v: string, c: number) => {
    if (!v) return;
    out.fields[k] = v;
    out.confidence[k] = c;
  };

  // Name: "mera naam Ramesh Kumar hai" or "main Ramesh hoon" / "main Ramesh, plumber hoon".
  const nameMatch =
    text.match(/(?:mera naam|my name is|naam)\s+([\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+)?)/u) ??
    text.match(/^(?:main|mai|i am)\s+([\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+)?)/u);
  if (nameMatch) {
    const words = nameMatch[1].split(" ").filter((w) => !STOP.has(w) && !TRADES.some(([re]) => re.test(w)));
    if (words.length) set("name", title(words.join(" ")), words.length === nameMatch[1].split(" ").length ? 0.85 : 0.75);
  }

  // Skills: every trade word heard, in the order spoken.
  const skills: string[] = [];
  for (const [re, label] of TRADES) if (re.test(text) && !skills.includes(label)) skills.push(label);
  if (skills.length) set("skills", skills.join(", "), 0.9);

  // Experience: the number before "saal"/"years".
  const sIdx = tokens.findIndex((t) => t === "saal" || t === "sal" || t === "years" || t === "varsh");
  if (sIdx > 0) {
    const n = readAmount(tokens.slice(Math.max(0, sIdx - 3), sIdx));
    if (n !== null && n <= 60) set("experience", String(n), 0.85);
  }

  // Areas: the words before "mein kaam" / "mein rehta", split on "aur" and commas.
  const areaMatch = text.match(/([\p{L}\p{M} ]+?)\s+(?:mein|me|in)\s+(?:kaam|rehta|rehti|rahta|work)/u);
  if (areaMatch) {
    const chunk = areaMatch[1].split(/\b(?:hai|hoon|hu|experience|ka|ki|saal)\b/).pop() ?? "";
    const areas = chunk
      .split(/\s+aur\s+|\s+and\s+/)
      .map((a) => a.split(" ").filter((w) => w && !STOP.has(w)).join(" "))
      .filter(Boolean)
      .map(title);
    if (areas.length) set("city", areas.join(", "), 0.75);
  }

  // Daily rate: the number before "rupaye" when "roz"/"din"/"dihadi" is near it.
  const rIdx = tokens.findIndex((t) => t === "rupaye" || t === "rupay");
  if (rIdx > 0 && /\b(roz|din|dihadi|daily|per day)\b/.test(text)) {
    let start = rIdx;
    while (start > 0 && rIdx - start < 4 && readAmount([tokens[start - 1]]) !== null) start--;
    const n = readAmount(tokens.slice(start, rIdx));
    if (n !== null) set("dailyRate", String(n), 0.8);
  }

  // Phone: a 10-digit Indian mobile number, spoken or typed with spaces.
  const phone = digits.replace(/\s+/g, "").match(/[6-9]\d{9}/);
  if (phone) set("phone", phone[0], 0.7);

  const langs: string[] = [];
  for (const [re, label] of LANGS) if (re.test(text) && !langs.includes(label)) langs.push(label);
  if (langs.length) set("langs", langs.join(", "), 0.85);

  return out;
}

/** A short sentence the app reads back before saving, built from the fields it heard. */
export function profileReadback(p: Partial<Profile>): string {
  return [p.name, p.skills, p.experience && `${p.experience} saal`, p.city, p.dailyRate && `₹${p.dailyRate}`, p.phone]
    .filter(Boolean)
    .join(", ");
}
