"use client";

import Link from "next/link";
import { ButtonLink, Card } from "@/components/kit";
import { Icon } from "@/components/Icon";
import { useAuth } from "@/lib/auth";
import { useI18n, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type JobStatus = "open" | "assigned" | "done" | "closed" | "cancelled";
export type Job = {
  id: string;
  seeker_id: string;
  trade: string;
  title: string;
  description: string;
  area: string;
  city: string;
  budget: number;
  scheduled_for: string;
  status: JobStatus;
  assigned_provider_id: string | null;
  transcript: string;
  seeker_rating: number | null;
  seeker_review: string;
  paid_amount?: number;
  created_at: string;
  updated_at: string;
  responses?: number;
  score?: number;
  reasons?: string[];
  my_response?: "interested" | "declined" | null;
  mine?: boolean;
};
export type Match = {
  provider_id: string;
  name: string;
  trade: string;
  areas: string;
  experience_years: number;
  daily_rate: number;
  jobs_done: number;
  rating: number | null;
  score: number;
  reasons: string[];
  avatar?: unknown;
};

const STATUS: Record<JobStatus, { key: Key; cls: string }> = {
  open: { key: "statusOpen", cls: "bg-saffron text-foreground" },
  assigned: { key: "statusAssigned", cls: "bg-foreground text-background" },
  done: { key: "statusDone", cls: "bg-leaf text-white" },
  closed: { key: "statusClosed", cls: "bg-muted text-muted-foreground" },
  cancelled: { key: "statusCancelled", cls: "bg-muted text-muted-foreground line-through" },
};

export function StatusPill({ status }: { status: JobStatus }) {
  const { t } = useI18n();
  return <span className={cn("label-mono rounded-full px-2.5 py-1", STATUS[status].cls)}>{t(STATUS[status].key)}</span>;
}

export function useTrade() {
  const { t } = useI18n();
  return (trade: string) => (trade ? t(`trade_${trade}` as Key) ?? trade : "");
}

/** The job's heading in the reader's language: "Electrician · Janakpuri". */
export function useJobTitle() {
  const trade = useTrade();
  return (j: Pick<Job, "trade" | "area">) => [trade(j.trade), j.area].filter(Boolean).join(" · ");
}

export function JobCard({ job, href }: { job: Job; href: string }) {
  const { t, money, date } = useI18n();
  const trade = useTrade();
  const title = useJobTitle();
  const reasonKey: Record<string, Key> = { trade: "matchTrade", area: "matchArea", city: "matchCity" };
  return (
    <Link href={href} className="surface-3d block rounded-2xl border border-border bg-card p-4 transition-transform hover:-translate-y-0.5 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="label-mono text-leaf">{job.budget > 0 ? money(job.budget) : trade(job.trade)}</p>
          <h3 className="font-display mt-0.5 truncate text-xl font-bold leading-tight">{title(job)}</h3>
        </div>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <StatusPill status={job.status} />
          {job.mine && <span className="label-mono rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{t("myPostedJobs")}</span>}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {job.scheduled_for && (
          <span className="flex items-center gap-1">
            <Icon name="calendar" className="size-4" />
            {date(job.scheduled_for.slice(0, 10))}
          </span>
        )}

        {typeof job.responses === "number" && job.status === "open" && <span>{t("responsesN", { n: job.responses })}</span>}
      </div>
      {!!job.reasons?.length && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.reasons.map((r) => (
            <span key={r} className="flex items-center gap-1 rounded-full bg-leaf/15 px-2.5 py-0.5 text-xs font-semibold text-leaf">
              <Icon name="check" className="size-3" />
              {t(reasonKey[r] ?? "matchTrade")}
            </span>
          ))}
        </div>
      )}
    </Link>
  );
}

/** Shown on job screens to guests, or when the API cannot be reached. */
export function SignInGate({ next }: { next: string }) {
  const { t } = useI18n();
  const { state } = useAuth();
  if (state === "loading") return <p className="text-muted-foreground">{t("loading")}</p>;
  return (
    <Card className="mx-auto max-w-md text-center">
      <div className="grid justify-items-center gap-4 py-4">
        <span className="orb grid size-16 place-items-center rounded-full">
          <Icon name="jobs" className="size-7" />
        </span>
        <h1 className="font-display text-2xl font-extrabold">{state === "offline" ? t("apiOffline") : t("signInToContinue")}</h1>
        <p className="text-muted-foreground">{t("guestNote")}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <ButtonLink href={`/login?next=${encodeURIComponent(next)}`} variant="primary">
            {t("signIn")}
          </ButtonLink>
          <ButtonLink href={`/login?mode=up&next=${encodeURIComponent(next)}`} variant="ghost">
            {t("signUp")}
          </ButtonLink>
        </div>
      </div>
    </Card>
  );
}

export function Stars({ value, onChange, size = "size-8" }: { value: number; onChange?: (n: number) => void; size?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex gap-1" role={onChange ? "radiogroup" : undefined} aria-label={t("rateWork")}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role={onChange ? "radio" : undefined}
          aria-checked={onChange ? value === n : undefined}
          aria-label={`${n}`}
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          className={cn("grid place-items-center", n <= value ? "text-saffron-deep" : "text-border")}
        >
          <svg viewBox="0 0 24 24" className={cn(size, "fill-current")} aria-hidden>
            <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" />
          </svg>
        </button>
      ))}
    </div>
  );
}
