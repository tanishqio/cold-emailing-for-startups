"use client";

import { useState, useTransition } from "react";
import { findEmailsAction, type FindEmailsActionResult } from "@/app/startups/[id]/actions";

// Runs engine 3B for this startup. No email is ever sent.
export function FindEmailsButton({ startupId, onDone }: { startupId: string; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<FindEmailsActionResult | null>(null);

  function run() {
    setOutcome(null);
    startTransition(async () => {
      const result = await findEmailsAction(startupId);
      setOutcome(result);
      if (result.ok) onDone();
    });
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="rounded border border-black px-3 py-1.5 text-sm disabled:opacity-40"
      >
        {pending ? "Finding founders and emails... (1-2 minutes)" : "Find emails"}
      </button>
      {outcome && !outcome.ok && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{outcome.error}</p>}
      {outcome?.ok && <p className="rounded bg-green-50 p-2 text-sm text-green-800">{describe(outcome.result)}</p>}
    </div>
  );
}

function describe(r: Extract<FindEmailsActionResult, { ok: true }>["result"]): string {
  if (r.skipped) return `Skipped: ${r.skipped}`;
  const founders = r.founders.length ? r.founders.map((f) => `${f.name} (${f.confidence})`).join(", ") : "no founders found";
  const email = r.best ? `best ${r.best.address} (${r.best.confidence})` : r.companyEmail ? `company inbox ${r.companyEmail}` : "no email found";
  const catchAll = r.isCatchAll === null ? "catch-all unknown" : r.isCatchAll ? "catch-all domain" : "not catch-all";
  return `${founders} · pattern ${r.pattern ?? "unknown"} · ${catchAll} · ${email}`;
}
