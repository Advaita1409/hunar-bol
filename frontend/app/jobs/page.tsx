"use client";

// Jobs, by persona. Customer: post by voice, then the list of their jobs.
// Worker: jobs matched to their trade and areas (best first), and the work assigned to them.

import { useCallback, useEffect, useState } from "react";
import { ButtonLink, Card, EmptyState, SectionTitle } from "@/components/kit";
import { PageHeader } from "@/components/PageHeader";
import { JobCard, SignInGate, type Job } from "@/components/jobs/shared";
import { VoiceJobComposer } from "@/components/jobs/VoiceJobComposer";
import { api, useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function JobsPage() {
  const { t } = useI18n();
  const { state, role, me } = useAuth();
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [assigned, setAssigned] = useState<Job[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await api<{ jobs: Job[]; assigned?: Job[] }>("/api/jobs");
      setJobs(r.jobs);
      setAssigned(r.assigned ?? []);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("apiOffline"));
      setJobs([]);
    }
  }, [t]);

  useEffect(() => {
    if (state !== "signed-in") return;
    setJobs(null);
    void load();
    const id = window.setInterval(() => document.visibilityState === "visible" && void load(), 20000);
    return () => window.clearInterval(id);
  }, [state, role, load]);

  if (state !== "signed-in") return <SignInGate next="/jobs" />;

  if (role === "seeker") {
    return (
      <div className="grid gap-8">
        <VoiceJobComposer onPosted={() => void load()} />
        <section>
          <SectionTitle>{t("myPostedJobs")}</SectionTitle>
          {jobs === null ? (
            <p className="text-muted-foreground">{t("loading")}</p>
          ) : jobs.length === 0 ? (
            <EmptyState text={t("noJobsPosted")} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {jobs.map((j) => (
                <JobCard key={j.id} job={j} href={`/jobs/${j.id}`} />
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  const noTrade = !me?.profiles.provider?.trade;
  return (
    <div className="grid gap-8">
      <PageHeader title={t("jobsForYou")} sub={t("roleProviderBody")} />
      {noTrade && (
        <Card className="border-saffron-deep">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-semibold">{t("setTradeFirst")}</p>
            <ButtonLink href="/account" variant="primary" icon="edit">
              {t("providerProfile")}
            </ButtonLink>
          </div>
        </Card>
      )}
      {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {assigned.length > 0 && (
        <section>
          <SectionTitle>{t("myAssigned")}</SectionTitle>
          <div className="grid gap-3 md:grid-cols-2">
            {assigned.map((j) => (
              <JobCard key={j.id} job={j} href={`/jobs/${j.id}`} />
            ))}
          </div>
        </section>
      )}
      <section>
        <SectionTitle>{t("statusOpen")}</SectionTitle>
        {jobs === null ? (
          <p className="text-muted-foreground">{t("loading")}</p>
        ) : jobs.length === 0 ? (
          <EmptyState text={t("noJobsFeed")} />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {jobs.map((j) => (
              <JobCard key={j.id} job={j} href={`/jobs/${j.id}`} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
