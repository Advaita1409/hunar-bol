// Days-worked statement for welfare registration (for example a state construction workers'
// welfare board, which usually asks for proof of about 90 days of work in the last 12 months).
// Built from the worker's own daily records; it has a line for the employer to sign.

import type { Entry } from "@/lib/store";
import type { Profile } from "@/lib/profile";

export type CertLang = "hi" | "en";

export const WELFARE_DAYS_GOAL = 90;

/** Distinct days worked in the 12 months up to `today`, with the entries inside that window. */
export function lastYear(entries: Entry[], today = new Date()) {
  const end = today.toISOString().slice(0, 10);
  const startD = new Date(today);
  startD.setFullYear(startD.getFullYear() - 1);
  startD.setDate(startD.getDate() + 1);
  const start = startD.toISOString().slice(0, 10);
  const inWindow = entries.filter((e) => e.date >= start && e.date <= end);
  const days = new Set(inWindow.map((e) => e.date));
  return { start, end, entries: inWindow, days: days.size };
}

/** Days worked per month for the last 12 months, oldest first (months with no work included). */
export function daysByMonth(entries: Entry[], today = new Date()) {
  const out: { ym: string; days: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    out.push({ ym, days: new Set(entries.filter((e) => e.date.startsWith(ym)).map((e) => e.date)).size });
  }
  return out;
}

function fmt(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function buildCertificate(x: { lang: CertLang; profile: Profile; entries: Entry[]; start: string; end: string; employer?: string }): string {
  const list = [...x.entries].filter((e) => !x.employer || e.employer === x.employer).sort((a, b) => a.date.localeCompare(b.date));
  const days = new Set(list.map((e) => e.date)).size;
  const name = x.profile.name || (x.lang === "hi" ? "[नाम]" : "[Name]");
  const skill = x.profile.skills || (x.lang === "hi" ? "[काम]" : "[Trade]");
  const place = x.profile.city || (x.lang === "hi" ? "[पता]" : "[Address]");
  const phone = x.profile.phone || (x.lang === "hi" ? "[फ़ोन]" : "[Phone]");
  const employers = [...new Set(list.map((e) => e.employer))];
  const rows = list.map((e, i) => `${i + 1}. ${fmt(e.date)} · ${e.employer}${e.site ? ` · ${e.site}` : ""}${e.hours ? ` · ${e.hours}${x.lang === "hi" ? " घंटे" : " h"}` : ""}`).join("\n");

  if (x.lang === "hi") {
    return `काम के दिनों का विवरण (कल्याण बोर्ड पंजीकरण हेतु)

नाम: ${name}
काम / हुनर: ${skill}
पता: ${place}
फ़ोन: ${phone}

अवधि: ${fmt(x.start)} से ${fmt(x.end)} तक
कुल काम के दिन: ${days}
ठेकेदार / नियोक्ता: ${employers.join(", ") || "—"}

दिनवार विवरण:
${rows || "—"}

मैं प्रमाणित करता/करती हूँ कि ऊपर दिया गया विवरण सही है।
कर्मचारी के हस्ताक्षर / अंगूठा: ____________

नियोक्ता / ठेकेदार द्वारा पुष्टि:
नाम: ____________   हस्ताक्षर व मुहर: ____________   दिनांक: ________

(यह विवरण हुनर बोल ऐप में रोज़ बोलकर दर्ज किए गए रिकॉर्ड से बना है।)`;
  }
  return `Statement of days worked (for welfare board registration)

Name: ${name}
Trade: ${skill}
Address: ${place}
Phone: ${phone}

Period: ${fmt(x.start)} to ${fmt(x.end)}
Total days worked: ${days}
Contractor / employer: ${employers.join(", ") || "—"}

Day-by-day details:
${rows || "—"}

I declare that the details above are true.
Worker's signature / thumb impression: ____________

Confirmed by employer / contractor:
Name: ____________   Signature & stamp: ____________   Date: ________

(These details come from daily spoken records kept in the Hunar Bol app.)`;
}
