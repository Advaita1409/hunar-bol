"use client";

// One job, seen by either side. Customer: who said yes, matched workers, give the job, chat,
// confirm and rate. Worker: details, say yes by voice or tap, chat, mark done.

import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button, Card, SectionTitle } from "@/components/kit";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { VoiceAnswer } from "@/components/jobs/VoiceAnswer";
import { SignInGate, StatusPill, Stars, useJobTitle, useTrade, type Job, type Match } from "@/components/jobs/shared";
import { api, useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { AvatarSilhouette } from "@/components/avatar/AvatarStage";
import { normaliseAvatar } from "@/lib/avatar/store";
import type { AvatarConfig } from "@/lib/avatar/types";

/** A worker's avatar from the API, filled out with defaults so older saves still draw. */
function workerAvatar(cfg: unknown): AvatarConfig | null {
  return cfg && typeof cfg === "object" && "profession" in cfg ? normaliseAvatar(cfg) : null;
}

type Response = { avatar?: unknown; provider_id: string; status: string; note: string; name: string; trade: string; experience_years: number; daily_rate: number; rating_sum: number; rating_count: number; jobs_done: number };
type Detail = Job & { responses?: Response[]; matches?: Match[]; seeker?: { name: string; area: string; city: string } | null };
type Msg = { id: string; sender_id: string; body: string; created_at: string; mine: boolean };

export default function JobPage() {
  const { id } = useParams<{ id: string }>();
  const { t, money, date, speechLang } = useI18n();
  const { state, me, role } = useAuth();
  const trade = useTrade();
  const jobTitle = useJobTitle();
  const [job, setJob] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [thread, setThread] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");
  const [busy, setBusy] = useState(false);
  const [payAmt, setPayAmt] = useState("");

  const load = useCallback(async () => {
    try {
      const j = await api<Detail>(`/api/jobs/${id}`);
      setJob(j);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("apiOffline"));
    }
  }, [id, t]);

  useEffect(() => {
    if (state === "signed-in") void load();
  }, [state, load]);

  if (state !== "signed-in") return <SignInGate next={`/jobs/${id}`} />;
  if (error) return <p role="alert" className="rounded-lg bg-destructive/10 p-4 text-destructive">{error}</p>;
  if (!job) return <p className="text-muted-foreground">{t("loading")}</p>;

  // One account can hold both roles: show the hirer's view only while in the Job Provider role.
  const mine = job.seeker_id === me?.user.id && role === "seeker";
  const iAmAssigned = job.assigned_provider_id === me?.user.id;

  async function act(path: string, body?: unknown, msg?: string) {
    setBusy(true);
    try {
      await api(`/api/jobs/${id}/${path}`, { method: "POST", json: body ?? {} });
      if (msg) {
        toast.success(msg);
        void speak(msg, speechLang);
      }
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("apiOffline"));
    } finally {
      setBusy(false);
    }
  }

  const chatWith = mine ? thread ?? job.assigned_provider_id : me?.user.id ?? null;

  return (
    <div className="grid gap-6">
      <PageHeader
        back={{ href: "/jobs", label: t(mine ? "myPostedJobs" : "jobsForYou") }}
        title={jobTitle(job)}
        sub={[job.scheduled_for && date(job.scheduled_for.slice(0, 10)), job.budget > 0 && money(job.budget)].filter(Boolean).join(" · ")}
        actions={<StatusPill status={job.status} />}
      />

      {job.transcript && (
        <Card>
          <p className="label-mono mb-1 text-muted-foreground">{t("jobDetails")}</p>
          <p className="text-lg">“{job.transcript}”</p>
        </Card>
      )}

      {/* Worker side */}
      {!mine && job.status === "open" && (
        <Card>
          {job.my_response === "interested" ? (
            <p className="flex items-center gap-2 font-semibold text-leaf">
              <Icon name="check" />
              {t("youSaidYes")}
            </p>
          ) : (
            <div className="grid gap-4">
            <VoiceAnswer
              expect={["yes", "no"]}
              prompt={t("sayYesNo")}
              disabled={busy}
              onAnswer={(a) => void act("responses", { status: a === "yes" ? "interested" : "declined" }, a === "yes" ? t("youSaidYes") : undefined)}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="success" icon="check" disabled={busy} onClick={() => void act("responses", { status: "interested" }, t("youSaidYes"))}>
                {t("iCanDoIt")}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => void act("responses", { status: "declined" })}>
                {t("notForMe")}
              </Button>
            </div>
            </div>
          )}
        </Card>
      )}
      {!mine && iAmAssigned && job.status === "assigned" && (
        <Card>
          <div className="grid gap-4">
            <VoiceAnswer expect={["done"]} prompt={t("sayDone")} disabled={busy} onAnswer={() => void act("complete", {}, t("statusDone"))} />
            <Button variant="success" icon="check" disabled={busy} onClick={() => void act("complete", {}, t("statusDone"))}>
              {t("markDone")}
            </Button>
          </div>
        </Card>
      )}
      {!mine && job.status === "closed" && iAmAssigned && (
        <Card>
          <Stars value={job.seeker_rating ?? 0} size="size-6" />
          {job.seeker_review && <p className="mt-2">“{job.seeker_review}”</p>}
          <p className="mt-2 text-sm text-muted-foreground">{t("addedToLedger")}</p>
        </Card>
      )}

      {/* Customer side */}
      {mine && job.status === "open" && (
        <>
          <section>
            <SectionTitle>{t("interestedWorkers")}</SectionTitle>
            {job.responses?.filter((r) => r.status === "interested").length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {job.responses
                  .filter((r) => r.status === "interested")
                  .map((r) => (
                    <WorkerCard
                      key={r.provider_id}
                      w={{ ...r, rating: r.rating_count ? Math.round((r.rating_sum / r.rating_count) * 10) / 10 : null }}
                      onAssign={() => void act("assign", { provider_id: r.provider_id }, t("statusAssigned"))}
                      onChat={() => setThread(r.provider_id)}
                      active={thread === r.provider_id}
                      busy={busy}
                    />
                  ))}
              </div>
            ) : (
              <Card className="text-muted-foreground">{t("noResponsesYet")}</Card>
            )}
          </section>
          {!!job.matches?.length && (
            <section>
              <SectionTitle>{t("matchedWorkers")}</SectionTitle>
              <div className="grid gap-3 md:grid-cols-2">
                {job.matches.map((m) => (
                  <WorkerCard key={m.provider_id} w={m} onAssign={() => void act("assign", { provider_id: m.provider_id }, t("statusAssigned"))} busy={busy} />
                ))}
              </div>
            </section>
          )}
          <Button variant="ghost" icon="close" disabled={busy} onClick={() => void act("cancel")}>
            {t("cancelJob")}
          </Button>
        </>
      )}
      {mine && (job.status === "assigned" || job.status === "done") && (
        <Card>
          <h2 className="font-display text-2xl font-bold">{t("rateWork")}</h2>
          <div className="mt-3">
            <Stars value={rating} onChange={setRating} />
          </div>
          <textarea
            value={review}
            onChange={(e) => setReview(e.target.value.slice(0, 500))}
            placeholder={t("reviewPh")}
            aria-label={t("reviewPh")}
            className="mt-3 min-h-20 w-full rounded-xl border bg-background p-3 text-base"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" icon="star" disabled={busy || !rating} onClick={() => void act("rate", { rating, review }, t("statusClosed"))}>
              {t("rateAndClose")}
            </Button>
            {job.status === "assigned" && (
              <Button variant="ghost" disabled={busy} onClick={() => void act("cancel")}>
                {t("cancelJob")}
              </Button>
            )}
          </div>
        </Card>
      )}
      {mine && job.status === "closed" && (
        <Card>
          <Stars value={job.seeker_rating ?? 0} size="size-6" />
          {job.seeker_review && <p className="mt-2">“{job.seeker_review}”</p>}
        </Card>
      )}

      {/* Job Provider records payment; it lands in the worker's wage record */}
      {mine && (job.status === "done" || job.status === "closed") && (
        <Card>
          <p className="font-semibold">{t("payTitle")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("paidSoFar", { amount: money(job.paid_amount ?? 0) })}
            {job.budget > 0 && ` · ${t("jobBudget")} ${money(job.budget)}`}
          </p>
          {!(job.budget > 0 && (job.paid_amount ?? 0) >= job.budget) && <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const amount = Number(payAmt.replace(/\D/g, ""));
              if (amount > 0) void act("pay", { amount }, t("paidDone", { amount: money(amount) })).then(() => setPayAmt(""));
            }}
          >
            <input
              inputMode="numeric"
              value={payAmt}
              onChange={(e) => setPayAmt(e.target.value.replace(/\D/g, "").slice(0, 7))}
              placeholder={money(Math.max(0, job.budget - (job.paid_amount ?? 0)) || 500)}
              aria-label={t("payTitle")}
              className="h-12 min-w-0 flex-1 rounded-xl border bg-background px-3 text-base"
            />
            <Button variant="success" icon="rupee" type="submit" disabled={busy || !payAmt}>
              {t("markPaid")}
            </Button>
          </form>}
        </Card>
      )}
      {!mine && iAmAssigned && (job.paid_amount ?? 0) > 0 && (
        <Card>
          <p className="font-semibold text-leaf">{t("paidDone", { amount: money(job.paid_amount ?? 0) })}</p>
        </Card>
      )}

      {/* Report and block the other side */}
      {(mine ? chatWith : job.seeker_id) && (
        <ReportButton userId={(mine ? chatWith : job.seeker_id)!} jobId={job.id} />
      )}

      {chatWith && job.status !== "cancelled" && (mine || job.status === "open" || iAmAssigned) && <Chat jobId={job.id} providerId={chatWith} />}
    </div>
  );
}

function ReportButton({ userId, jobId }: { userId: string; jobId: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const reasons = ["no_show", "fraud", "abuse", "unsafe", "unpaid", "other"] as const;
  if (done) return <p className="text-sm text-muted-foreground">{t("reportDone")}</p>;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="justify-self-start text-sm font-semibold text-destructive underline underline-offset-4">
        {t("reportBlock")}
      </button>
    );
  return (
    <Card>
      <p className="font-semibold">{t("reportWhy")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {reasons.map((r) => (
          <button
            key={r}
            type="button"
            onClick={async () => {
              try {
                await api(`/api/users/${userId}/report`, { method: "POST", json: { reason: r, job_id: jobId, block: true } });
                setDone(true);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : t("apiOffline"));
              }
            }}
            className="h-10 rounded-lg border px-3 text-sm font-medium hover:border-destructive"
          >
            {t(`report_${r}` as "report_other")}
          </button>
        ))}
        <button type="button" onClick={() => setOpen(false)} className="h-10 px-3 text-sm text-muted-foreground">
          {t("cancel")}
        </button>
      </div>
    </Card>
  );
}

function WorkerCard({ w, onAssign, onChat, active, busy }: { w: Omit<Match, "score" | "reasons" | "areas"> & { areas?: string; avatar?: unknown }; onAssign: () => void; onChat?: () => void; active?: boolean; busy: boolean }) {
  const { t, money } = useI18n();
  const trade = useTrade();
  return (
    <div className={cn("surface-3d rounded-2xl border bg-card p-4", active && "border-foreground")}>
      <div className="flex items-start gap-3">
        <span className="studio grid size-14 shrink-0 place-items-end justify-center overflow-hidden rounded-xl font-display text-xl font-extrabold">
          {workerAvatar(w.avatar) ? <AvatarSilhouette a={workerAvatar(w.avatar)!} className="h-12" /> : <span className="self-center">{(w.name || "?").slice(0, 1).toUpperCase()}</span>}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display truncate text-lg font-bold">{w.name || trade(w.trade)}</p>
          <p className="text-sm text-muted-foreground">
            {[trade(w.trade), w.experience_years ? t("yearsExp", { n: w.experience_years }) : "", w.daily_rate ? t("perDay", { amt: money(w.daily_rate) }) : "", w.jobs_done ? t("jobsDoneN", { n: w.jobs_done }) : ""].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className="flex items-center gap-1 text-sm font-bold">
          <Icon name="star" className="size-4 text-saffron-deep" />
          {w.rating ?? t("newWorker")}
        </span>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="dark" className="flex-1" disabled={busy} onClick={onAssign}>
          {t("assign")}
        </Button>
        {onChat && (
          <Button variant="ghost" icon="chat" onClick={onChat} aria-pressed={active}>
            {t("chat")}
          </Button>
        )}
      </div>
    </div>
  );
}

function Chat({ jobId, providerId }: { jobId: string; providerId: string }) {
  const { t } = useI18n();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ messages: Msg[] }>(`/api/jobs/${jobId}/messages?provider_id=${encodeURIComponent(providerId)}`);
      setMsgs(r.messages);
    } catch {
      /* keep what we have */
    }
  }, [jobId, providerId]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => document.visibilityState === "visible" && void load(), 5000);
    return () => window.clearInterval(id);
  }, [load]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText("");
    try {
      await api(`/api/jobs/${jobId}/messages`, { method: "POST", json: { body, provider_id: providerId } });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("apiOffline"));
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border bg-card">
      <h2 className="flex items-center gap-2 border-b px-4 py-3 font-semibold">
        <Icon name="chat" />
        {t("chat")}
      </h2>
      <div ref={list} className="max-h-80 space-y-2 overflow-y-auto p-4" aria-live="polite">
        {msgs.length === 0 && <p className="text-sm text-muted-foreground">{t("noMessages")}</p>}
        {msgs.map((m) => (
          <p key={m.id} className={cn("max-w-[80%] rounded-lg px-3 py-2 text-[15px]", m.mine ? "ml-auto bg-foreground text-background" : "border bg-background")}>
            {m.body}
          </p>
        ))}
      </div>
      <form onSubmit={send} className="flex gap-2 border-t p-3">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("messagePh")} aria-label={t("messagePh")} className="h-11 min-w-0 flex-1 rounded-lg border bg-background px-3 text-base" />
        <button type="submit" aria-label={t("send")} className="grid size-11 place-items-center rounded-lg bg-foreground text-background">
          <Icon name="send" className="size-4" />
        </button>
      </form>
    </section>
  );
}
