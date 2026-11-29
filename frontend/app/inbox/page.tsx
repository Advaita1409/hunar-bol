"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, EmptyState } from "@/components/kit";
import { Icon, type IconName } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { SignInGate } from "@/components/jobs/shared";
import { api, useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Note = { id: string; kind: string; title: string; body: string; link: string; read_at: string | null; created_at: string };

const KIND_ICON: Record<string, IconName> = { job_match: "jobs", job_response: "check", job_assigned: "check", job_done: "check", job_rated: "star", message: "chat", job_cancelled: "close" };

export default function InboxPage() {
  const { t, date } = useI18n();
  const { state } = useAuth();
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
                  <span className={cn("block", !n.read_at && "font-semibold")}>{n.title}</span>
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
