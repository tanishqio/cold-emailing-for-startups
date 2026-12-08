"use client";

import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EmailBadge, FactChip, FounderSourceBadge, MatchLabelBadge } from "@/components/badges";
import { EmptyPanel, EmptyState } from "@/components/EmptyState";
import { FounderProfile } from "@/components/founders/FounderProfile";
import { BreakdownTable } from "@/components/people/BreakdownTable";
import { Section } from "@/components/Section";
import { CompanyLogo, SegmentScore } from "@/components/table/DataTable";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { FounderSource } from "@/lib/founderSource";
import type { ShownEmail } from "@/lib/emailLabel";
import { initials } from "@/lib/initials";
import type { MatchItem } from "@/lib/matching/getMatches";
import type { FounderDetail } from "@/lib/startups/getFounder";
import { useFetchJson } from "@/lib/useFetchJson";
import { cn } from "@/lib/utils";

type Data = { founder: FounderDetail; source: FounderSource; email: ShownEmail; match: MatchItem | null; hasDraft: boolean };

const TABS = [
  { id: "why", label: "Why this match" },
  { id: "background", label: "Background" },
] as const;

export function FounderView() {
  const { founderId } = useParams<{ founderId: string }>();
  const { data, error, notFound, loading } = useFetchJson<Data>(`/api/people/${founderId}`);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("why");

  if (loading) return <Skeleton className="h-72 w-full rounded-xl" />;
  if (notFound) return <EmptyPanel title="This founder does not exist">They may have been removed from the database.</EmptyPanel>;
  if (error || !data) return <EmptyPanel title="Something went wrong">{error}</EmptyPanel>;

  const { founder, match } = data;
  const s = founder.startup;

  return (
    <div className="space-y-6">
      <Link href="/people" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> All people
      </Link>

      <header className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-start gap-4 p-6">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-lg font-semibold text-white">{initials(founder.name)}</span>
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-2xl font-semibold tracking-tight">{founder.name}</h2>
            <p className="text-muted-foreground">{founder.role}</p>
            <p className="flex items-center gap-1.5 text-sm">
              <CompanyLogo name={s.name} domain={s.domain} />
              <Link href={`/startups/${s.id}`} className="font-medium hover:underline">
                {s.name}
              </Link>
              {s.city && <span className="text-muted-foreground">· {s.city}</span>}
            </p>
          </div>
          <Button asChild>
            <Link href={data.hasDraft ? `/emails?founder=${founder.id}` : `/emails?founder=${founder.id}&write=1`}>
              <Mail /> {data.hasDraft ? "Open email" : "Write email"}
            </Link>
          </Button>
        </div>

        <dl className="grid border-t border-border text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Cell label="Match">
            {match ? (
              <span className="flex flex-wrap items-center gap-2">
                <SegmentScore score={match.score} /> <MatchLabelBadge label={match.label} />
              </span>
            ) : (
              <span className="text-muted-foreground">Not ranked yet</span>
            )}
          </Cell>
          <Cell label="Website">
            {s.website || s.domain ? (
              <a href={s.website ?? `https://${s.domain}`} target="_blank" rel="noopener noreferrer" className="underline decoration-border underline-offset-4 hover:decoration-foreground">
                {s.domain ?? s.website}
              </a>
            ) : (
              <span className="text-muted-foreground">Not found yet</span>
            )}
          </Cell>
          <Cell label="Email">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs">{data.email.address ?? "not found"}</span>
              <EmailBadge badge={data.email.badge} />
            </span>
          </Cell>
          <Cell label="Found on">
            <FounderSourceBadge source={data.source} />
          </Cell>
        </dl>
      </header>

      {match && (
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm">{match.reason}</p>
          {match.sharedFacts.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {match.sharedFacts.map((f) => (
                <FactChip key={`${f.kind}-${f.label}`} fact={f} />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex gap-1 border-b border-border" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn("-mb-px border-b-2 px-3 py-2 text-sm transition-colors", tab === t.id ? "border-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "why" &&
        (match ? (
          <Section title="Score breakdown">
            <BreakdownTable match={match} />
            {match.sharedFacts.length === 0 && <EmptyState>No shared college, company, skill or sector found. Ranked on role and reachability.</EmptyState>}
            <p className="text-xs text-muted-foreground">Every fact comes from your CV and this founder&apos;s stored sources.</p>
          </Section>
        ) : (
          <EmptyPanel title="Not ranked yet">Press Re-rank on the People page to see the breakdown.</EmptyPanel>
        ))}

      {tab === "background" && <FounderProfile founder={founder} />}
    </div>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1 border-border px-6 py-4 sm:border-r sm:last:border-r-0 sm:[&:nth-child(2n)]:border-r-0 lg:[&:nth-child(2n)]:border-r lg:last:border-r-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
