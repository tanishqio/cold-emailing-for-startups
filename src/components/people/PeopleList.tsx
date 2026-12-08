"use client";

import { Loader2, RefreshCw, Search, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { EmailBadge } from "@/components/badges";
import { EmptyPanel } from "@/components/EmptyState";
import { BulkGenerate, type BulkFounder } from "@/components/people/BulkGenerate";
import { Checkbox, CompanyLogo, SegmentScore, TableFrame, Td, Th, Tr } from "@/components/table/DataTable";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { AI_OFF } from "@/lib/demoMode";
import { DEFAULT_FORMAT, EMAIL_FORMATS, FORMATS, type EmailFormat } from "@/lib/emails/formats";
import type { MatchItem } from "@/lib/matching/getMatches";
import { SECTOR_OPTIONS } from "@/lib/profile/schema";
import { cn } from "@/lib/utils";

type Data = { matches: MatchItem[]; hasProfile: boolean; verified: boolean; founderCount: number };

const ALL = "all";

// People: every ranked founder in one table. Tick the ones to write to, pick an email format,
// and Generate emails writes them all, then opens them for review on the Emails page.
export function PeopleList() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ranking, setRanking] = useState(false);
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState(ALL);
  const [label, setLabel] = useState(ALL);
  const [hasEmail, setHasEmail] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drafted, setDrafted] = useState<Set<string>>(new Set());
  const [format, setFormat] = useState<EmailFormat>(DEFAULT_FORMAT);
  const [batch, setBatch] = useState<BulkFounder[] | null>(null);

  const load = useCallback(() => {
    fetch("/api/matches")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Could not load your matches.");
        setData(body);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
    // Who already has a first email (kept as it is when generating again).
    fetch("/api/emails")
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { founders: { id: string; drafts: { kind: string }[] }[] } | null) => {
        if (body) setDrafted(new Set(body.founders.filter((f) => f.drafts.some((d) => d.kind === "initial")).map((f) => f.id)));
      })
      .catch(() => undefined);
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

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.matches ?? []).filter(
      (m) =>
        (!q || m.name.toLowerCase().includes(q) || m.startup.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)) &&
        (sector === ALL || m.startup.sectors.includes(sector as never)) &&
        (label === ALL || m.label === label) &&
        (!hasEmail || m.email.badge !== "none"),
    );
  }, [data, query, sector, label, hasEmail]);

  function toggle(id: string, on: boolean) {
    setSelected((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  const allVisibleSelected = visible.length > 0 && visible.every((m) => selected.has(m.founderId));
  const someVisibleSelected = visible.some((m) => selected.has(m.founderId));

  function toggleAll(on: boolean) {
    setSelected((s) => {
      const next = new Set(s);
      for (const m of visible) {
        if (on) next.add(m.founderId);
        else next.delete(m.founderId);
      }
      return next;
    });
  }

  function startBatch() {
    const chosen = (data?.matches ?? []).filter((m) => selected.has(m.founderId));
    setBatch(chosen.map((m) => ({ id: m.founderId, name: m.name, startupName: m.startup.name, hasDraft: drafted.has(m.founderId) })));
  }

  if (error) return <EmptyPanel title="Something went wrong">{error}</EmptyPanel>;
  if (!data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[480px] w-full rounded-xl" />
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

  if (batch) {
    return (
      <BulkGenerate
        founders={batch}
        format={format}
        onBack={() => {
          setBatch(null);
          setSelected(new Set());
          load();
        }}
      />
    );
  }

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">People</h2>
          <p className="text-sm text-muted-foreground">
            {data.matches.length > 0 ? (
              <>
                <span className="font-medium text-foreground">{data.matches.length}</span> founders ranked for you
              </>
            ) : (
              "Not ranked yet."
            )}
          </p>
        </div>
        <Button variant={data.matches.length ? "outline" : "default"} onClick={rerank} disabled={ranking}>
          {ranking ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          {data.matches.length ? "Re-rank" : "Find my people"}
        </Button>
      </div>

      {data.matches.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search people, roles or companies"
                aria-label="Search"
                className="h-9 w-full rounded-lg border border-border bg-background pr-3 pl-9 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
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
              <SelectTrigger className="w-40 bg-background" aria-label="Match">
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
          </div>

          <p className="text-xs text-muted-foreground">
            {visible.length === data.matches.length ? `1-${visible.length} of ${data.matches.length}` : `${visible.length} of ${data.matches.length} shown`}
          </p>

          {visible.length === 0 ? (
            <EmptyPanel title="No founders match these filters" />
          ) : (
            <TableFrame>
              <thead>
                <tr>
                  <Th className="w-10">
                    <Checkbox checked={allVisibleSelected} indeterminate={someVisibleSelected} onChange={toggleAll} label="Select all shown" />
                  </Th>
                  <Th className="w-12">Rank</Th>
                  <Th>Person</Th>
                  <Th>Company and website</Th>
                  <Th className="w-32">Match</Th>
                  <Th>Why</Th>
                  <Th>Email</Th>
                </tr>
              </thead>
              <tbody>
                {visible.map((m) => {
                  const on = selected.has(m.founderId);
                  return (
                    <Tr key={m.founderId} selected={on} onClick={() => toggle(m.founderId, !on)} className="cursor-pointer">
                      <Td>
                        <Checkbox checked={on} onChange={(v) => toggle(m.founderId, v)} label={`Select ${m.name}`} />
                      </Td>
                      <Td className="text-muted-foreground tabular-nums">{m.rank}</Td>
                      <Td>
                        <Link href={`/people/${m.founderId}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline">
                          {m.name}
                        </Link>
                        <span className="block max-w-40 truncate text-xs text-muted-foreground" title={m.role}>
                          {m.role}
                        </span>
                      </Td>
                      <Td>
                        <span className="flex items-center gap-2">
                          <CompanyLogo name={m.startup.name} domain={m.startup.domain} />
                          <Link href={`/startups/${m.startup.id}`} onClick={(e) => e.stopPropagation()} className="whitespace-nowrap hover:underline">
                            {m.startup.name}
                          </Link>
                          {drafted.has(m.founderId) && <span className="rounded-full border border-border px-1.5 text-[10px] text-muted-foreground">drafted</span>}
                        </span>
                        {m.startup.domain ? (
                          <a
                            href={m.startup.website ?? `https://${m.startup.domain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="mt-0.5 block pl-7 text-xs text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
                          >
                            {m.startup.domain}
                          </a>
                        ) : (
                          <span className="mt-0.5 block pl-7 text-xs text-muted-foreground/60">website not found</span>
                        )}
                      </Td>
                      <Td>
                        <SegmentScore score={m.score} />
                      </Td>
                      <Td>
                        <span className="line-clamp-2 min-w-36 text-muted-foreground" title={m.reason}>
                          {m.reason}
                        </span>
                      </Td>
                      <Td>
                        <EmailBadge badge={m.email.badge} />
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </TableFrame>
          )}
        </>
      )}

      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 md:pl-60">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.35)]">
            <span className="text-sm font-medium tabular-nums">{selected.size} selected</span>
            <Select value={format} onValueChange={(v) => setFormat(v as EmailFormat)}>
              <SelectTrigger size="sm" className="w-64 bg-background" aria-label="Email format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EMAIL_FORMATS.map((f) => (
                  <SelectItem key={f} value={f}>
                    {FORMATS[f].label}
                    {FORMATS[f].recommended ? " (recommended)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => setSelected(new Set())}>
              <X /> Clear selection
            </Button>
            <Button size="sm" onClick={startBatch} disabled={AI_OFF}>
              <Sparkles /> Generate {selected.size === 1 ? "email" : "emails"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
