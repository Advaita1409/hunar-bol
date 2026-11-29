// Rule-based parser for Hindi/Hinglish. No AI key needed.
// Turns a transcript into an intent and fields, each with a confidence score.

export type Intent = "workday" | "question" | "payment" | "unknown";

export type Draft = {
  intent: Intent;
  employer: string | null;
  site: string | null;
  hours: number | null;
  amount: number | null;
  confidence: { employer: number; site: number; hours: number; amount: number };
};

// Common Devanagari words that browsers return for hi-IN, mapped to Latin.
const DEVANAGARI: Record<string, string> = {
  "आठ": "aath", "सौ": "sau", "हज़ार": "hazaar", "हजार": "hazaar", "दो": "do",
  "तीन": "teen", "चार": "chaar", "पांच": "paanch", "पाँच": "paanch", "छह": "chhe",
  "सात": "saat", "नौ": "nau", "दस": "das", "बीस": "bees", "डेढ़": "dedh",
  "घंटे": "ghante", "घंटा": "ghanta", "रुपये": "rupaye", "रुपए": "rupaye",
  "जी": "ji", "साइट": "site", "पे": "pe", "में": "mein", "ठेकेदार": "thekedaar",
  "कितना": "kitna", "बाकी": "baaki", "बाकी ": "baaki", "आज": "aaj", "कल": "kal",
  "कमाया": "kamaya", "कमाई": "kamai", "हिसाब": "hisaab", "दिखाओ": "dikhao", "खोलो": "kholo", "नमस्ते": "namaste",
  "धन्यवाद": "dhanyavad", "शुक्रिया": "shukriya", "महीने": "mahine", "इस": "is", "बंद": "band", "रिपोर्ट": "report", "अवतार": "avatar",
  "दिए": "diye", "दिये": "diye", "काम": "kaam", "मिले": "mile", "मिला": "mila", "ने": "ne", "से": "se",
};

const NUMBERS: Record<string, number> = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chh: 6,
  saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, pandrah: 15, bees: 20,
  pachchis: 25, tees: 30, chalis: 40, pachaas: 50, pachas: 50, saath: 60,
  sattar: 70, assi: 80, nabbe: 90,
};

/** Swaps whole Devanagari words only, so "का" is not replaced inside "द्वारका". */
export function replaceWords(input: string, map: Record<string, string>): string {
  let out = input;
  for (const [dev, lat] of Object.entries(map)) {
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{M}])${dev}(?![\\p{L}\\p{M}])`, "gu"), ` ${lat} `);
  }
  return out;
}

export function normalise(input: string): string {
  let out = input.trim();
  out = replaceWords(out, DEVANAGARI);
  return out
    .toLowerCase()
    .replace(/[?!.,।]/g, " ")
    .replace(/₹|\brs\b\.?/g, " rupaye ")
    .replace(/\s+/g, " ")
    .trim();
}

// "aath sau" -> 800, "do hazaar" -> 2000, "dedh hazaar" -> 1500, "250" -> 250
export function readAmount(tokens: string[]): number | null {
  let total = 0;
  let current = 0;
  let seen = false;
  for (const t of tokens) {
    if (/^\d+(\.\d+)?$/.test(t)) { current += Number(t); seen = true; continue; }
    if (t === "dedh") { current = 1.5; seen = true; continue; }
    if (t === "sau") { current = (current || 1) * 100; seen = true; continue; }
    if (t === "hazaar" || t === "hazar") { total += (current || 1) * 1000; current = 0; seen = true; continue; }
    if (t in NUMBERS) { current += NUMBERS[t]; seen = true; continue; }
    if (seen) break;
  }
  const result = total + current;
  return seen && result > 0 ? Math.round(result) : null;
}

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export function parse(raw: string): Draft {
  const text = normalise(raw);
  const tokens = text.split(" ").filter(Boolean);
  const draft: Draft = {
    intent: "unknown",
    employer: null,
    site: null,
    hours: null,
    amount: null,
    confidence: { employer: 0, site: 0, hours: 0, amount: 0 },
  };

  if (tokens.includes("kitna") && tokens.includes("baaki")) {
    draft.intent = "question";
    const jiIdx = tokens.indexOf("ji");
    if (jiIdx > 0) {
      draft.employer = titleCase(tokens[jiIdx - 1]);
      draft.confidence.employer = 0.9;
    }
    return draft;
  }

  // Payment: "Sharma ji ne paanch sau diye" -> amount is the number run before "diye".
  const dIdx = tokens.findIndex((t) => ["diye", "diya", "mile", "mila", "milay"].includes(t));
  if (dIdx > 0) {
    let start = dIdx;
    while (start > 0 && (isNumberToken(tokens[start - 1]) || tokens[start - 1] === "rupaye")) start--;
    const paid = readAmount(tokens.slice(start, dIdx));
    if (paid !== null) {
      draft.intent = "payment";
      draft.amount = paid;
      draft.confidence.amount = 0.9;
    }
  }

  // Hours: the number right before "ghante" or "ghanta".
  const gIdx = tokens.findIndex((t) => t === "ghante" || t === "ghanta" || t === "hours");
  if (gIdx > 0) {
    const h = readAmount(tokens.slice(Math.max(0, gIdx - 2), gIdx));
    if (h !== null) {
      draft.hours = h;
      draft.confidence.hours = 0.9;
    }
  }

  // Amount: the number run right before "rupaye" (workday).
  const rIdx = tokens.findIndex((t) => t === "rupaye" || t === "rupay");
  if (rIdx > 0 && draft.intent !== "payment") {
    let start = rIdx;
    while (start > 0 && isNumberToken(tokens[start - 1])) start--;
    const a = readAmount(tokens.slice(start, rIdx));
    if (a !== null) {
      draft.amount = a;
      draft.confidence.amount = 0.9;
      if (draft.intent === "unknown") draft.intent = "workday";
    }
  }

  // Employer: the word before "ji", or after "thekedaar".
  const jiIdx = tokens.indexOf("ji");
  const thIdx = tokens.findIndex((t) => t === "thekedaar" || t === "thekedar");
  if (jiIdx > 0 && !["aaj", "kal", "ghante"].includes(tokens[jiIdx - 1])) {
    draft.employer = titleCase(tokens[jiIdx - 1]);
    draft.confidence.employer = 0.9;
  } else if (thIdx >= 0 && tokens[thIdx + 1]) {
    draft.employer = titleCase(tokens[thIdx + 1]);
    draft.confidence.employer = 0.7;
  }

  // Site: the word before "site" or "mein".
  const sIdx = tokens.findIndex((t) => t === "site" || t === "mein");
  if (sIdx > 0 && !isNumberToken(tokens[sIdx - 1])) {
    draft.site = titleCase(tokens[sIdx - 1]);
    draft.confidence.site = 0.8;
  }

  if (draft.intent === "unknown" && draft.hours !== null) draft.intent = "workday";
  return draft;
}

function isNumberToken(t: string) {
  return /^\d+(\.\d+)?$/.test(t) || t in NUMBERS || ["sau", "hazaar", "hazar", "dedh"].includes(t);
}
