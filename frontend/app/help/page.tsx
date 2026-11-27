"use client";

import { PageHeader } from "@/components/PageHeader";
import { Icon, type IconName } from "@/components/Icon";
import { ButtonLink, Card, IconTile, SectionTitle, type TileTone } from "@/components/kit";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useI18n, type Key } from "@/lib/i18n";

const COMMANDS: { icon: IconName; tone: TileTone; title: Key; say: string }[] = [
  { icon: "work", tone: "saffron", title: "helpCmdWork", say: "Aaj Dwarka site pe aath ghante kaam kiya, aath sau rupaye, Sharma ji" },
  { icon: "dues", tone: "sky", title: "helpCmdAsk", say: "Sharma ji ka kitna baaki hai?" },
  { icon: "check", tone: "leaf", title: "helpCmdPay", say: "Sharma ji ne paanch sau diye" },
  { icon: "rupee", tone: "violet", title: "helpCmdTotal", say: "Kul kitna baaki hai?" },
];

const FAQ: [Key, Key][] = [
  ["faqDataQ", "faqDataA"],
  ["faqMicQ", "faqMicA"],
  ["faqWrongQ", "faqWrongA"],
  ["faqInternetQ", "faqInternetA"],
];

export default function HelpPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t("helpTitle")} sub={t("helpSub")} />

      <section>
        <SectionTitle>{t("helpSteps")}</SectionTitle>
        <ol className="grid gap-3 md:grid-cols-3">
          {(["helpStep1", "helpStep2", "helpStep3"] as Key[]).map((k, i) => (
            <li key={k} className="surface-3d rounded-2xl bg-card p-5">
              <span className="tile-3d grid size-10 place-items-center rounded-full text-base font-bold">{i + 1}</span>
              <p className="mt-3 font-semibold">{t(k)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8">
        <SectionTitle>{t("helpWhatToSay")}</SectionTitle>
        <ul className="grid gap-3 md:grid-cols-2">
          {COMMANDS.map((c) => (
            <li key={c.title} className="flex gap-4 surface-3d rounded-2xl bg-card p-5">
              <IconTile icon={c.icon} tone={c.tone} />
              <div className="min-w-0">
                <p className="font-semibold">{t(c.title)}</p>
                <p className="mt-1 text-muted-foreground">&ldquo;{c.say}&rdquo;</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <SectionTitle>{t("faqTitle")}</SectionTitle>
        <Accordion type="single" collapsible className="surface-3d rounded-2xl bg-card px-5">
          {FAQ.map(([q, a]) => (
            <AccordionItem key={q} value={q}>
              <AccordionTrigger className="py-4 text-base font-semibold">{t(q)}</AccordionTrigger>
              <AccordionContent className="text-base text-muted-foreground">{t(a)}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <Card className="mt-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-semibold">{t("helpReady")}</p>
        <ButtonLink href="/" variant="primary" icon="mic">
          {t("speakNow")}
        </ButtonLink>
        </div>
      </Card>
    </>
  );
}
