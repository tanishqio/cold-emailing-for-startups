"use client";

import { useState, useTransition } from "react";
import { DemoNote } from "@/components/DemoNote";
import { DEMO_MODE } from "@/lib/demoMode";
import { enrichStartupAction, type EnrichActionResult } from "@/app/startups/[id]/actions";

export function EnrichButton({ startupId, onDone }: { startupId: string; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<EnrichActionResult | null>(null);

  function enrich() {
    setOutcome(null);
    startTransition(async () => {
      const result = await enrichStartupAction(startupId);
      setOutcome(result);
      if (result.ok) onDone();
    });
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={enrich}
        disabled={pending || DEMO_MODE}
        className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-40"
      >
        {pending ? "Enriching... (up to a minute)" : "Enrich"}
      </button>
      <DemoNote />
      {outcome && !outcome.ok && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{outcome.error}</p>}
      {outcome?.ok && <p className="rounded-xl border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-300">{describe(outcome.result)}</p>}
    </div>
  );
}

function describe(r: Extract<EnrichActionResult, { ok: true }>["result"]): string {
  const domain = r.domain ? `${r.domain} (${r.method})` : "no domain found";
  const founders = r.llm === "ok" ? `${r.founders.length} founder(s)` : `founder extraction ${r.llm}`;
  const flags = r.flags.length ? ` · flags: ${r.flags.join(", ")}` : "";
  return `${domain} · ${r.pagesFetched} pages · ${founders} · ${r.emailsOnSite} email(s) on site · MX: ${r.provider ?? "none"}${flags}`;
}
