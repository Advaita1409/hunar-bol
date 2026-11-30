"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, EmptyState } from "@/components/kit";
import { Icon, type IconName } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { SignInGate } from "@/components/jobs/shared";
import { api, useAuth } from "@/lib/auth";
import { useI18n, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Note = { id: string; kind: string; title: string; body: string; link: string; read_at: string | null; created_at: string };

const KIND_ICON: Record<string, IconName> = { job_applied: "check", job_match: "jobs", job_response: "check", job_assigned: "check", job_done: "check", job_rated: "star", message: "chat", job_cancelled: "close" };

/** Notifications are stored with an English title; rebuild it in the reader's language from its kind. */
function useNoteTitle() {
  const { t } = useI18n();
  return (n: Note) => {
    const m = (re: RegExp) => n.title.match(re);
    switch (n.kind) {
      case "job_match": {
        const x = m(/^New (\w+) job(?: in (.+))?$/);
        if (!x) return n.title;
        const trade = (t(`trade_${x[1]}` as Key) as string) || x[1];
        return t("note_job_match" as Key, { trade, area: x[2] ? t("note_in_area" as Key, { area: x[2] }) : "" });
      }
      case "job_applied":
        return t("youSaidYes");
      case "job_assigned":
        return t("note_job_assigned" as Key);
      case "job_cancelled":
        return t("note_job_cancelled" as Key);
      case "job_done":
        return t("note_job_done" as Key);
      case "job_paid": {
        const x = m(/₹(\d+)/);
        return x ? t("note_job_paid" as Key, { amount: x[1] }) : n.title;
      }
      case "job_rated": {
        const x = m(/(\d)★/);
        return x ? t("note_job_rated" as Key, { rating: x[1] }) : n.title;
      }
      case "job_response": {
        const x = m(/^(.*) can do your job$/);
        return x ? t("note_job_response" as Key, { name: x[1] }) : n.title;
      }
      case "message": {
        const x = m(/^Message from (.*)$/);
        return x ? t("note_message" as Key, { name: x[1] === "someone" ? t("note_someone" as Key) : x[1] }) : n.title;
      }
      default:
        return n.title;
    }
  };
}

export default function InboxPage() {
  const { t, date } = useI18n();
  const { state } = useAuth();
  const noteTitle = useNoteTitle();
  const [items, setItems] = useState<Note[] | null>(null);

  useEffect(() => {
    if (state !== "signed-in") return;
    void api<{ items: Note[] }>("/api/notifications").then((r) => setItems(r.items)).catch(() => setItems([]));
  }, [state]);

  if (state !== "signed-in") return <SignInGate next="/inbox" />;

  async function readAll() {
    await api("/api/notifications/read", { method: "POST" }).catch(() => undefined);
    setItems((xs) => xs?.map((x) => ({ ...x, read_at: x.read_at ?? new Date().toISOString() })) ?? null);
    window.dispatchEvent(new Event("hunarbol:inbox"));
  }

  return (
    <div>
      <PageHeader
        title={t("inboxTitle")}
        actions={items?.some((x) => !x.read_at) ? <Button variant="ghost" icon="check" onClick={() => void readAll()}>{t("markAllRead")}</Button> : undefined}
      />
      {items === null ? (
        <p className="text-muted-foreground">{t("loading")}</p>
      ) : items.length === 0 ? (
        <EmptyState text={t("inboxEmpty")} />
      ) : (
        <ul className="grid gap-2">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                href={n.link || "/jobs"}
                className={cn("flex items-start gap-3 rounded-xl border bg-card p-4 hover:border-foreground/40", !n.read_at && "border-l-4 border-l-saffron-deep")}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted">
                  <Icon name={KIND_ICON[n.kind] ?? "bell"} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block", !n.read_at && "font-semibold")}>{noteTitle(n)}</span>
                  {n.body && <span className="block truncate text-sm text-muted-foreground">{n.body}</span>}
                </span>
                <span className="label-mono shrink-0 text-muted-foreground">{date(n.created_at.slice(0, 10))}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
