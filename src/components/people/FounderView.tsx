"use client";

import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EmailBadge, FactChip, FounderSourceBadge, MatchLabelBadge } from "@/components/badges";
import { EmptyPanel, EmptyState } from "@/components/EmptyState";
import { ExternalLink } from "@/components/ExternalLink";
import { FounderProfile } from "@/components/founders/FounderProfile";
import { BreakdownTable } from "@/components/people/BreakdownTable";
import { ScoreBar } from "@/components/ScoreBar";
import { Section } from "@/components/Section";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { FounderSource } from "@/lib/founderSource";
import type { ShownEmail } from "@/lib/emailLabel";
import type { MatchItem } from "@/lib/matching/getMatches";
import type { FounderDetail } from "@/lib/startups/getFounder";
import { useFetchJson } from "@/lib/useFetchJson";

type Data = { founder: FounderDetail; source: FounderSource; email: ShownEmail; match: MatchItem | null; hasDraft: boolean };

const TABS = [
  { id: "why", label: "Why this match" },
  { id: "background", label: "Background" },
  { id: "startup", label: "Startup" },
] as const;

export function FounderView() {
  const { founderId } = useParams<{ founderId: string }>();
  const { data, error, notFound, loading } = useFetchJson<Data>(`/api/people/${founderId}`);
  const [tab, setTab] = useState<string>("why");

  if (loading) return <Skeleton className="h-72 w-full rounded-xl" />;
  if (notFound) return <EmptyPanel title="This founder does not exist">They may have been removed from the database.</EmptyPanel>;
  if (error || !data) return <EmptyPanel title="Something went wrong">{error}</EmptyPanel>;

  const { founder, match } = data;
  const s = founder.startup;

  return (
    <div className="space-y-8">
      <Link href="/people" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> All people
      </Link>

      <header className="grid gap-6 rounded-xl border border-border bg-card p-6 md:grid-cols-[1fr_280px]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <FounderSourceBadge source={data.source} />
            <EmailBadge badge={data.email.badge} />
          </div>
          <h2 className="font-heading text-4xl font-semibold tracking-[-0.04em]">{founder.name}</h2>
          <p className="text-muted-foreground">
            {founder.role} at{" "}
            <Link href={`/startups/${s.id}`} className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
              {s.name}
            </Link>
            {s.city ? ` · ${s.city}` : ""}
          </p>
          {match && <p className="max-w-xl text-sm">{match.reason}</p>}
        </div>
        <div className="flex flex-col justify-between gap-4">
          {match ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Rank #{match.rank}</span>
                <MatchLabelBadge label={match.label} />
              </div>
              <ScoreBar score={match.score} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Not ranked yet. Use Re-rank on the People page.</p>
          )}
          <Button asChild size="lg" className="h-10">
            <Link href={data.hasDraft ? `/emails?founder=${founder.id}` : `/emails?founder=${founder.id}&write=1`}>
              <Mail /> {data.hasDraft ? "Open email" : "Write email"}
            </Link>
          </Button>
        </div>
      </header>

      <div className="flex gap-1 rounded-lg border border-border bg-card p-1 sm:inline-flex" role="tablist">
        <AnimatedBackground
          defaultValue={tab}
          onValueChange={(id) => id && setTab(id)}
          className="rounded-md bg-background/10"
          transition={{ type: "spring", bounce: 0.15, duration: 0.35 }}
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              data-id={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className="px-3 py-1.5 text-sm text-muted-foreground transition-colors data-[checked=true]:text-foreground"
            >
              {t.label}
            </button>
          ))}
        </AnimatedBackground>
      </div>

      {tab === "why" &&
        (match ? (
          <div className="grid gap-6 md:grid-cols-[1fr_320px]">
            <Section title="Score breakdown">
              <BreakdownTable match={match} />
            </Section>
            <Section title="What you have in common">
              {match.sharedFacts.length === 0 ? (
                <EmptyState>No shared college, company, skill or sector found. Ranked on role and reachability.</EmptyState>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {match.sharedFacts.map((f) => (
                    <FactChip key={`${f.kind}-${f.label}`} fact={f} />
                  ))}
                </div>
              )}
              <p className="text-xs text-muted-foreground">Every fact comes from your CV and this founder&apos;s stored sources.</p>
            </Section>
          </div>
        ) : (
          <EmptyPanel title="Not ranked yet">Run Find my people on the Background page to see the breakdown.</EmptyPanel>
        ))}

      {tab === "background" && <FounderProfile founder={founder} />}

      {tab === "startup" && (
        <Section title={s.name}>
          {s.description ? <p className="leading-relaxed">{s.description}</p> : <EmptyState>No description yet.</EmptyState>}
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[
              ["Sector", s.sector],
              ["Stage", s.stage],
              ["City", s.city],
              ["Website", s.website],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd>{label === "Website" && value ? <ExternalLink href={value} /> : (value ?? "Not found yet")}</dd>
              </div>
            ))}
          </dl>
          <Link href={`/startups/${s.id}`} className="text-sm underline decoration-border underline-offset-4">
            Full startup page
          </Link>
        </Section>
      )}
    </div>
  );
}
