"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StartupTable } from "@/components/startups/StartupTable";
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
    <main className="mx-auto w-full max-w-4xl space-y-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Startups</h1>
        <Link href="/startups/new" className="rounded bg-black px-3 py-1.5 text-sm text-white">
          Add company
        </Link>
      </div>
      <div className="flex flex-wrap gap-3">
        <input
          className="flex-1 rounded border border-gray-300 px-2 py-1.5 text-sm"
          placeholder="Search by name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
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

      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!error && startups === null && <p className="text-sm text-gray-600">Loading...</p>}
      {startups && <StartupTable startups={startups} />}
    </main>
  );
}
