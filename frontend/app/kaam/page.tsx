"use client";

import { useEffect, useState } from "react";
import { EntryList } from "@/components/EntryList";
import { PageHeader } from "@/components/PageHeader";
import { useI18n } from "@/lib/i18n";
import { loadEntries, type Entry } from "@/lib/store";

export default function WorkPage() {
  const { t } = useI18n();
  const [entries, setEntries] = useState<Entry[]>([]);
  useEffect(() => setEntries(loadEntries()), []);
  return (
    <>
      <PageHeader title={t("workTitle")} sub={`${t("workSub")} · ${t("totalRecords", { n: entries.length })}`} />
      <EntryList entries={entries} />
    </>
  );
}
