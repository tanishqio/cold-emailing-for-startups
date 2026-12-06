"use client";

import { useState, useTransition } from "react";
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
        disabled={pending}
        className="rounded bg-black px-3 py-1.5 text-sm text-white disabled:opacity-40"
      >
        {pending ? "Enriching... (up to a minute)" : "Enrich"}
      </button>
      {outcome && !outcome.ok && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{outcome.error}</p>}
      {outcome?.ok && <p className="rounded bg-green-50 p-2 text-sm text-green-800">{describe(outcome.result)}</p>}
    </div>
  );
}

function describe(r: Extract<EnrichActionResult, { ok: true }>["result"]): string {
  const domain = r.domain ? `${r.domain} (${r.method})` : "no domain found";
  const founders = r.llm === "ok" ? `${r.founders.length} founder(s)` : `founder extraction ${r.llm}`;
  const flags = r.flags.length ? ` · flags: ${r.flags.join(", ")}` : "";
  return `${domain} · ${r.pagesFetched} pages · ${founders} · ${r.emailsOnSite} email(s) on site · MX: ${r.provider ?? "none"}${flags}`;
}
