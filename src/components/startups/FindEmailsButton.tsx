"use client";

import { useState, useTransition } from "react";
import { DemoNote } from "@/components/DemoNote";
import { DEMO_MODE } from "@/lib/demoMode";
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
        disabled={pending || DEMO_MODE}
        className="inline-flex h-9 items-center rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-40"
      >
        {pending ? "Finding founders and emails... (1-2 minutes)" : "Find emails"}
      </button>
      <DemoNote />
      {outcome && !outcome.ok && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{outcome.error}</p>}
      {outcome?.ok && <p className="rounded-xl border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-300">{describe(outcome.result)}</p>}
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
