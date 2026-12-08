"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { StartupTable } from "@/components/startups/StartupTable";
import { Button } from "@/components/ui/button";
import { STATUS_LABELS } from "@/components/StatusBadge";
import type { StartupListItem } from "@/lib/startups/listStartups";
import { STARTUP_STATUSES } from "@/lib/startups/status";

export default function StartupsPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [startups, setStartups] = useState<StartupListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status) params.set("status", status);

    // Wait a moment after typing so every keystroke does not hit the API.
    const timer = setTimeout(() => {
      fetch(`/api/startups?${params}`, { signal: controller.signal })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) throw new Error(data.error ?? "Could not load startups.");
          setStartups(data.startups);
          setError(null);
        })
        .catch((err: Error) => {
          if (err.name !== "AbortError") setError(err.message);
        });
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, status]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Startups"
        subtitle="The self-sourced database: Indian startups, with the founders and emails the engine found."
        actions={
          <Button asChild>
            <Link href="/startups/new">
              <Plus /> Add company
            </Link>
          </Button>
        }
      />
      <div className="flex flex-wrap gap-3">
        <input
          className="h-9 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          placeholder="Search by name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className="h-9 rounded-lg border border-border bg-background px-2 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {STARTUP_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="rounded-xl border border-border bg-card p-4 text-sm text-destructive">{error}</p>}
      {!error && startups === null && <p className="text-sm text-muted-foreground">Loading...</p>}
      {startups && <StartupTable startups={startups} filtered={Boolean(q.trim() || status)} />}
    </div>
  );
}
