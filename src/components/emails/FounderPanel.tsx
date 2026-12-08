"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { EmailBadge, FactChip, FounderSourceBadge } from "@/components/badges";
import { CompanyLogo, SegmentScore } from "@/components/table/DataTable";
import { Skeleton } from "@/components/ui/skeleton";
import type { ShownEmail } from "@/lib/emailLabel";
import type { FounderSource } from "@/lib/founderSource";
import { initials } from "@/lib/initials";
import type { MatchItem } from "@/lib/matching/getMatches";
import type { FounderDetail } from "@/lib/startups/getFounder";
import { useFetchJson } from "@/lib/useFetchJson";

type Data = { founder: FounderDetail; source: FounderSource; email: ShownEmail; match: MatchItem | null };

// Who the email is for, beside the editor: the founder, their company, why they match you, and
// their background, so you can check the email against it without leaving the page.
export function FounderPanel({ founderId }: { founderId: string }) {
  const { data, loading, error } = useFetchJson<Data>(`/api/people/${founderId}`);

  if (loading) return <Skeleton className="h-[520px] w-full rounded-xl" />;
  if (error || !data) return <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Could not load this person.</p>;

  const { founder, match } = data;
  const s = founder.startup;

  return (
    <aside className="space-y-5 rounded-xl border border-border bg-card p-5 text-sm lg:sticky lg:top-20 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-sm font-semibold text-white">{initials(founder.name)}</span>
        <div className="min-w-0">
          <Link href={`/people/${founder.id}`} className="flex items-center gap-1 font-semibold hover:underline">
            {founder.name} <ArrowUpRight className="size-3.5 text-muted-foreground" />
          </Link>
          <p className="text-muted-foreground">{founder.role}</p>
          <p className="mt-1 flex items-center gap-1.5">
            <CompanyLogo name={s.name} domain={s.domain} />
            <Link href={`/startups/${s.id}`} className="hover:underline">
              {s.name}
            </Link>
            {s.city && <span className="text-muted-foreground">· {s.city}</span>}
          </p>
        </div>
      </div>

      <dl className="space-y-2 border-t border-border pt-4">
        <Row label="Website">
          {s.website || s.domain ? (
            <a href={s.website ?? `https://${s.domain}`} target="_blank" rel="noopener noreferrer" className="underline decoration-border underline-offset-4 hover:decoration-foreground">
              {s.domain ?? s.website}
            </a>
          ) : (
            <span className="text-muted-foreground">not found</span>
          )}
        </Row>
        <Row label="Email">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-xs break-all">{data.email.address ?? "not found"}</span>
            <EmailBadge badge={data.email.badge} />
          </span>
        </Row>
        <Row label="Found on">
          <FounderSourceBadge source={data.source} />
        </Row>
        {match && (
          <Row label="Match">
            <SegmentScore score={match.score} />
          </Row>
        )}
      </dl>

      {match && (
        <div className="space-y-2 border-t border-border pt-4">
          <p className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">Why you match</p>
          <p>{match.reason}</p>
          {match.sharedFacts.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {match.sharedFacts.map((f) => (
                <FactChip key={`${f.kind}-${f.label}`} fact={f} />
              ))}
            </div>
          )}
        </div>
      )}

      {s.description && (
        <div className="space-y-1 border-t border-border pt-4">
          <p className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">About {s.name}</p>
          <p className="text-foreground/85">{s.description}</p>
        </div>
      )}

      <div className="space-y-3 border-t border-border pt-4">
        <p className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">Experience</p>
        {founder.experience.length === 0 ? (
          <p className="text-muted-foreground">None found yet.</p>
        ) : (
          <ol className="space-y-3 border-l border-border pl-4">
            {founder.experience.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute top-1.5 -left-[20.5px] size-2 rounded-full bg-zinc-400" aria-hidden />
                <p className="font-medium">{e.title ?? e.company}</p>
                {e.title && <p className="text-muted-foreground">{e.company}</p>}
                {(e.startDate || e.endDate) && <p className="text-xs text-muted-foreground">{[e.startDate, e.endDate].filter(Boolean).join(" to ")}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <p className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">Education</p>
        {founder.education.length === 0 ? (
          <p className="text-muted-foreground">None found yet.</p>
        ) : (
          founder.education.map((e) => (
            <div key={e.id}>
              <p className="font-medium">{e.institution}</p>
              <p className="text-xs text-muted-foreground">
                {[e.degree, e.field].filter(Boolean).join(", ")}
                {(e.startYear || e.endYear) && ` (${e.startYear ?? "?"} to ${e.endYear ?? "?"})`}
              </p>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[84px_1fr] items-center gap-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
