// Builds a wage complaint letter from the worker's own records. The letter can be printed, shared
// on WhatsApp, or copied. Labour offices accept Hindi and English, so those are the two letter
// languages, whatever language the app screens are in.

import type { Entry } from "@/lib/store";
import type { Profile } from "@/lib/profile";

export type LetterLang = "hi" | "en";

export type LetterInput = {
  lang: LetterLang;
  to: string;
  employer: string;
  profile: Profile;
  unpaid: Entry[]; // workdays with money still due, oldest first
  totalDue: number;
  today: string; // YYYY-MM-DD
};

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function fmtDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function rows(unpaid: Entry[], lang: LetterLang) {
  return unpaid
    .map((e, i) => {
      const due = e.amount - e.paid;
      const site = e.site || "—";
      const hrs = e.hours ? (lang === "hi" ? `${e.hours} घंटे` : `${e.hours} hours`) : "";
      return lang === "hi"
        ? `${i + 1}. ${fmtDate(e.date)} · ${site}${hrs ? ` · ${hrs}` : ""} · तय मज़दूरी ${rupees(e.amount)} · मिला ${rupees(e.paid)} · बाकी ${rupees(due)}`
        : `${i + 1}. ${fmtDate(e.date)} · ${site}${hrs ? ` · ${hrs}` : ""} · agreed wage ${rupees(e.amount)} · paid ${rupees(e.paid)} · due ${rupees(due)}`;
    })
    .join("\n");
}

export function buildLetter(x: LetterInput): string {
  const name = x.profile.name || (x.lang === "hi" ? "[आपका नाम]" : "[Your name]");
  const phone = x.profile.phone || (x.lang === "hi" ? "[फ़ोन नंबर]" : "[Phone number]");
  const place = x.profile.city || (x.lang === "hi" ? "[पता / शहर]" : "[Address / city]");
  const skill = x.profile.skills ? ` (${x.profile.skills})` : "";
  const n = x.unpaid.length;
  const first = x.unpaid[0]?.date;
  const last = x.unpaid[n - 1]?.date;

  if (x.lang === "hi") {
    return `सेवा में,
${x.to}

विषय: मज़दूरी का भुगतान न होने की शिकायत

महोदय/महोदया,

मैं ${name}${skill}, निवासी ${place}, निवेदन करता/करती हूँ कि मैंने ठेकेदार ${x.employer} के लिए ${n} दिन काम किया (${fmtDate(first)} से ${fmtDate(last)} तक)। तय मज़दूरी में से ${rupees(x.totalDue)} अभी तक नहीं दिए गए हैं।

काम के दिनों का विवरण (मेरे द्वारा उसी दिन दर्ज किया गया):
${rows(x.unpaid, "hi")}

कुल बाकी मज़दूरी: ${rupees(x.totalDue)}

कृपया ठेकेदार से मेरी बकाया मज़दूरी दिलवाने की कृपा करें। ज़रूरत पड़ने पर मैं और जानकारी देने के लिए तैयार हूँ।

धन्यवाद।

दिनांक: ${fmtDate(x.today)}
नाम: ${name}
फ़ोन: ${phone}
हस्ताक्षर / अंगूठा: ____________

(यह विवरण हुनर बोल ऐप में रोज़ बोलकर दर्ज किए गए रिकॉर्ड से बना है।)`;
  }

  return `To,
${x.to}

Subject: Complaint about unpaid wages

Sir/Madam,

I, ${name}${skill}, of ${place}, worked for the contractor ${x.employer} for ${n} day(s) between ${fmtDate(first)} and ${fmtDate(last)}. Of the agreed wages, ${rupees(x.totalDue)} has not been paid to me.

Details of the workdays (recorded by me on the same day):
${rows(x.unpaid, "en")}

Total wages due: ${rupees(x.totalDue)}

I request you to kindly help me recover my unpaid wages from the contractor. I am ready to give any further information needed.

Thank you.

Date: ${fmtDate(x.today)}
Name: ${name}
Phone: ${phone}
Signature / thumb impression: ____________

(These details come from daily spoken records kept in the Hunar Bol app.)`;
}
