"use client";

import { ChevronRight, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { DirectionAwareItem, DirectionAwareList } from "@/components/aceternity/DirectionAwareList";
import { EmailBadge, FactChip, FounderSourceBadge, MatchLabelBadge } from "@/components/badges";
import { EmptyPanel } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { ScoreBar } from "@/components/ScoreBar";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { MatchItem } from "@/lib/matching/getMatches";
import { SECTOR_OPTIONS } from "@/lib/profile/schema";
import { cn } from "@/lib/utils";

type Data = { matches: MatchItem[]; hasProfile: boolean; verified: boolean; founderCount: number };

const ALL = "all";

export function PeopleList() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ranking, setRanking] = useState(false);
  const [sector, setSector] = useState(ALL);
  const [label, setLabel] = useState(ALL);
  const [hasEmail, setHasEmail] = useState(false);

  const load = useCallback(() => {
    fetch("/api/matches")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Could not load your matches.");
        setData(body);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  async function rerank() {
    setRanking(true);
    try {
      const r = await fetch("/api/matches", { method: "POST" });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error ?? "Could not rank founders.");
      toast.success(`Re-ranked ${body.count} founders`, {
        description: body.fitMode === "embeddings" ? "Skills fit from local embeddings." : "Skills fit from keyword overlap (no embedding model).",
      });
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRanking(false);
    }
  }

  const visible = useMemo(
    () =>
      (data?.matches ?? []).filter(
        (m) =>
          (sector === ALL || m.startup.sectors.includes(sector as never)) &&
          (label === ALL || m.label === label) &&
          (!hasEmail || m.email.badge !== "none"),
      ),
    [data, sector, label, hasEmail],
  );

  if (error) return <EmptyPanel title="Something went wrong">{error}</EmptyPanel>;
  if (!data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-64" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!data.hasProfile) {
    return (
      <EmptyPanel
        title="Upload your CV first"
        action={
          <Button asChild className="bg-brand text-white">
            <Link href="/upload">Upload your CV</Link>
          </Button>
        }
      >
        Founders are ranked against your colleges, companies, skills and a few quick answers.
      </EmptyPanel>
    );
  }

  if (!data.verified) {
    return (
      <EmptyPanel
        title="Finalize your profile first"
        action={
          <Button asChild className="bg-brand text-white">
            <Link href="/profile?verify=1">Check your profile</Link>
          </Button>
        }
      >
        Founders are ranked only from a profile you have checked. It takes a minute.
      </EmptyPanel>
    );
  }

  if (data.founderCount === 0) {
    return (
      <EmptyPanel title="No founders in the database yet">
        The engine has not found founders yet. Run it from a startup page, or load test data with npm run db:seed-demo.
      </EmptyPanel>
    );
  }

  const fitMode = data.matches[0]?.fitMode;

  return (
    <div>
      <PageHeader
        title="People"
        subtitle={
          data.matches.length > 0
            ? `${data.matches.length} founders ranked for you. Skills fit from ${fitMode === "keywords" ? "keyword overlap" : "local embeddings"}.`
            : "Not ranked yet."
        }
        actions={
          <Button variant={data.matches.length ? "outline" : "default"} onClick={rerank} disabled={ranking}>
            {ranking ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {data.matches.length ? "Re-rank" : "Find my people"}
          </Button>
        }
      />

      {data.matches.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <Select value={sector} onValueChange={setSector}>
            <SelectTrigger className="w-40 bg-background" aria-label="Sector">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All sectors</SelectItem>
              {SECTOR_OPTIONS.filter((o) => o.value !== "other").map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={label} onValueChange={setLabel}>
            <SelectTrigger className="w-40 bg-background" aria-label="Match label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All matches</SelectItem>
              <SelectItem value="Strong">Strong (70+)</SelectItem>
              <SelectItem value="Good">Good (40-69)</SelectItem>
              <SelectItem value="Weak">Weak (under 40)</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" aria-pressed={hasEmail} onClick={() => setHasEmail(!hasEmail)} className={cn("bg-background", hasEmail && "border-foreground")}>
            Has email
          </Button>
          <span className="ml-auto text-xs text-muted-foreground">{visible.length} shown</span>
        </div>
      )}

      {data.matches.length > 0 && visible.length === 0 && <EmptyPanel title="No founders match these filters" />}

      <DirectionAwareList>
        {visible.map((m, index) => (
          <DirectionAwareItem key={m.founderId} id={m.founderId} className="rounded-xl border border-border bg-card">
            <MatchRow match={m} index={index} />
          </DirectionAwareItem>
        ))}
      </DirectionAwareList>
    </div>
  );
}

function MatchRow({ match: m, index }: { match: MatchItem; index: number }) {
  const chips = m.sharedFacts.filter((f) => f.kind !== "location").slice(0, 3);
  return (
    <Link href={`/people/${m.founderId}`} className="grid gap-4 p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:grid-cols-[1fr_240px] md:gap-8 rounded-xl">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-xs text-muted-foreground tabular-nums">#{m.rank}</span>
          <span className="text-base font-semibold tracking-tight">{m.name}</span>
          <span className="text-sm text-muted-foreground">
            {m.role} · {m.startup.name}
            {m.startup.city ? ` · ${m.startup.city}` : ""}
          </span>
          <FounderSourceBadge source={m.source} />
        </div>
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((f) => (
              <FactChip key={`${f.kind}-${f.label}`} fact={f} />
            ))}
          </div>
        )}
        <p className="text-sm text-foreground/80">{m.reason}</p>
      </div>
      <div className="flex flex-col justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <MatchLabelBadge label={m.label} />
            <EmailBadge badge={m.email.badge} />
          </div>
          <ScoreBar score={m.score} delay={Math.min(index * 0.04, 0.6)} />
        </div>
        <span className="hidden items-center justify-end gap-1 text-xs text-muted-foreground md:flex">
          View profile <ChevronRight className="size-3.5" />
        </span>
      </div>
    </Link>
  );
}
