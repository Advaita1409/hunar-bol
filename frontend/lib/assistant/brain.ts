// The assistant's "brain": turns what the worker said into a reply and, optionally, an action.
//
// The default brain runs entirely on the phone with simple rules, so it works offline and needs no
// key. A cloud brain (OpenAI, Claude, Gemini...) can be registered with registerBrain() and chosen
// later; it must return the same BrainReply shape, so the assistant UI does not change.

import { parse, normalise } from "@/lib/parse";
import { loadEntries, owedByEmployer, summarise } from "@/lib/store";
import type { Key } from "@/lib/i18n";

export type BrainContext = {
  t: (key: Key, vars?: Record<string, string | number>) => string;
  money: (n: number) => string;
  avatarName: string;
  profession: string;
  /** Active persona when signed in; guests are treated as workers. */
  role?: "seeker" | "provider";
};

export type BrainReply = {
  text: string;
  /** Go to this page after replying. */
  navigate?: string;
  /** Hand a work or payment sentence to Home, which opens the confirm card. */
  command?: string;
  /** A spoken job request, handed to the Jobs screen's composer. */
  job?: string;
  /** The worker asked the assistant to stop listening. */
  stop?: boolean;
};

export type Brain = { id: string; reply: (input: string, ctx: BrainContext) => Promise<BrainReply> };

const brains = new Map<string, Brain>();
export function registerBrain(b: Brain) {
  brains.set(b.id, b);
}
export function getBrain(id = "local"): Brain {
  return brains.get(id) ?? brains.get("local")!;
}

const has = (text: string, words: string[]) => words.some((w) => new RegExp(`(^|\\s)${w}(\\s|$)`).test(text));

const PAGES: { words: string[]; href: string; label: Key }[] = [
  { words: ["naya kaam", "naye kaam", "kaam dhoondo", "kaam dhundo", "jobs", "job", "kaam chahiye", "suchna", "inbox"], href: "/jobs", label: "navJobs" },
  { words: ["hisaab", "hisab", "baaki", "dues", "udhaar"], href: "/hisaab", label: "navDues" },
  { words: ["kaam", "work", "records", "din"], href: "/kaam", label: "navWork" },
  { words: ["report", "riport"], href: "/report", label: "navReport" },
  { words: ["avatar", "studio", "kirdar"], href: "/avatar", label: "navAvatar" },
  { words: ["profile", "parichay"], href: "/profile", label: "navProfile" },
  { words: ["settings", "setting"], href: "/settings", label: "navSettings" },
  { words: ["praman", "welfare", "board", "certificate"], href: "/welfare", label: "navWelfare" },
  { words: ["madad", "help"], href: "/help", label: "navHelp" },
];

const TRADE_WORDS = [
  "electrician", "bijli", "plumber", "nal", "carpenter", "badhai", "painter", "paint", "mistri", "mason",
  "mechanic", "technician", "ac", "safai", "cleaner", "driver", "इलेक्ट्रीशियन", "प्लंबर", "मिस्त्री", "पेंटर", "बढ़ई",
];

registerBrain({
  id: "local",
  async reply(input, ctx) {
    const text = normalise(input);
    const { t, money } = ctx;

    if (has(text, ["bas", "band", "stop", "ruko", "बस"])) return { text: t("assistBye"), stop: true };
    if (has(text, ["dhanyavad", "dhanyawad", "shukriya", "thanks", "thank"])) return { text: t("assistThanks") };
    if (has(text, ["namaste", "namaskar", "hello", "hi", "hey", "ram ram", "salaam"]) && text.split(" ").length <= 4)
      return { text: t("assistGreeting", { name: ctx.avatarName || "" }).replace(" !", "!") };
    if (has(text, ["kya kar sakte", "kya kar sakti", "what can you", "help me", "madad karo", "kaise"]) || text === "help")
      return { text: t("assistHelp") };
    if (has(text, ["main kaun", "mera avatar", "who am i", "mera naam"]))
      return { text: ctx.avatarName ? t("assistWho", { name: ctx.avatarName, profession: ctx.profession }) : t("assistWhoNone"), navigate: ctx.avatarName ? undefined : "/avatar" };

    // Earnings this month
    if (has(text, ["kamaya", "kamai", "kamaai", "earned", "earning", "kamaye"])) {
      const ym = new Date().toISOString().slice(0, 7);
      const s = summarise(loadEntries().filter((e) => e.date.startsWith(ym)));
      return { text: t("assistEarned", { amount: money(s.earned), days: s.days }) };
    }

    // Opening a page: "hisaab dikhao", "report kholo", "avatar pe chalo"
    if (has(text, ["dikhao", "kholo", "open", "show", "chalo", "jao", "le chalo"])) {
      const page = PAGES.find((p) => has(text, p.words));
      if (page) return { text: t("assistGoing", { page: t(page.label) }), navigate: page.href };
    }

    // "Kal Janakpuri mein plumber chahiye": a job request. Customers post it; workers asking for
    // work ("mujhe kaam chahiye") are taken to their matched jobs instead.
    const wantsWorker = /(chahiye|chaahiye|bulao|bhejo|need|चाहिए)/.test(text) && TRADE_WORDS.some((w) => text.includes(w));
    if (wantsWorker && ctx.role === "seeker") return { text: t("assistJobGo"), navigate: "/jobs", job: input };
    if (has(text, ["mujhe kaam chahiye", "kaam chahiye", "koi kaam", "naya kaam"]) || (wantsWorker && ctx.role === "provider"))
      return { text: t(ctx.role ? "assistGoing" : "assistSignInJobs", { page: t("navJobs") }), navigate: ctx.role ? "/jobs" : "/login" };

    const d = parse(input);
    if (d.intent === "question") {
      const owed = owedByEmployer(loadEntries());
      const target = d.employer ? owed.filter((o) => o.employer.toLowerCase() === d.employer!.toLowerCase()) : owed;
      const total = target.reduce((s, o) => s + o.owed, 0);
      if (!total) return { text: t("noDueReply") };
      return { text: d.employer ? t("employerDue", { employer: d.employer, amount: money(total) }) : t("totalDueReply", { amount: money(total) }) };
    }
    if (d.intent === "workday" || d.intent === "payment") return { text: t("assistLogging"), command: input, navigate: "/" };

    return { text: t("assistUnknown") };
  },
});
