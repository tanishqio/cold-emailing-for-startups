"use client";

import { ArrowLeft, ArrowRight, Check, Square } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Terminal, TypingLine } from "@/components/ui/terminal";
import { FORMATS, type EmailFormat } from "@/lib/emails/formats";
import { generateDraft } from "@/lib/emails/generateClient";
import { cn } from "@/lib/utils";

export type BulkFounder = { id: string; name: string; startupName: string; hasDraft: boolean };

type Line = { id: number; text: string; tone?: "muted" | "success" | "error" };

// Writes the first email for each selected founder, one at a time, with the same terminal log as
// the CV upload. Founders who already have a first email keep it. Cancel stops after the current one.
export function BulkGenerate({ founders, format, onBack }: { founders: BulkFounder[]; format: EmailFormat; onBack: () => void }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [done, setDone] = useState(0);
  const [state, setState] = useState<"running" | "finished" | "cancelled">("running");
  const [ready, setReady] = useState<string[]>([]);
  const cancel = useRef<AbortController | null>(null);
  const started = useRef(false);
  const nextId = useRef(0);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const controller = new AbortController();
    cancel.current = controller;
    const add = (text: string, tone?: Line["tone"]) => setLines((l) => [...l, { id: nextId.current++, text, tone }]);

    void (async () => {
      add(`$ proofr write --format ${format} --count ${founders.length}`, "muted");
      add(`Format: ${FORMATS[format].label}. Every email is checked against your CV and the founder's data.`, "muted");
      const written: string[] = [];
      for (const f of founders) {
        if (controller.signal.aborted) break;
        if (f.hasDraft) {
          add(`- ${f.name} (${f.startupName}): already has a first email, kept as it is`, "muted");
          written.push(f.id);
          setDone((n) => n + 1);
          continue;
        }
        add(`> Writing to ${f.name} at ${f.startupName}...`);
        const t = Date.now();
        try {
          const { draft } = await generateDraft({ founderId: f.id, kind: "initial", format, signal: controller.signal });
          const seconds = ((Date.now() - t) / 1000).toFixed(1);
          add(
            draft.model === "template"
              ? `  done in ${seconds} s: fact-only template (the model's draft failed the fact check)`
              : `  done in ${seconds} s: written by ${draft.model}, facts checked`,
            "success",
          );
          written.push(f.id);
        } catch (error) {
          if (controller.signal.aborted) break;
          add(`  failed: ${(error as Error).message}`, "error");
        }
        setDone((n) => n + 1);
      }
      setReady(written);
      if (controller.signal.aborted) {
        add("Stopped. The emails written so far are saved.", "muted");
        setState("cancelled");
      } else {
        add(`Finished: ${written.length} of ${founders.length} emails ready for review.`, "success");
        setState("finished");
      }
    })();
    // No abort on unmount: React's dev double-mount would cancel the run, and leaving the page
    // should not throw away emails that are being written (each one is saved as it finishes).
  }, [founders, format]);

  const percent = founders.length ? Math.round((done / founders.length) * 100) : 100;
  const reviewHref = `/emails?queue=${ready.join(",")}`;

  return (
    <div className="mx-auto max-w-[760px] space-y-5 pt-4">
      <div className="space-y-4 rounded-xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              {state === "running" ? "Your emails are being written" : state === "finished" ? "Your emails are ready" : "Stopped"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {state === "running" ? "One at a time, so every email is checked. You can leave this page open." : "Review each one before you send it."}
            </p>
          </div>
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            {done} / {founders.length}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <div className={cn("h-full rounded-full bg-foreground transition-[width] duration-500", state === "cancelled" && "bg-zinc-400")} style={{ width: `${percent}%` }} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button variant="outline" onClick={onBack} disabled={state === "running"}>
            <ArrowLeft /> Back to People
          </Button>
          {state === "running" ? (
            <Button variant="outline" onClick={() => cancel.current?.abort()}>
              <Square /> Cancel
            </Button>
          ) : ready.length > 0 ? (
            <Button asChild>
              <Link href={reviewHref}>
                <Check /> Review {ready.length} {ready.length === 1 ? "email" : "emails"} <ArrowRight />
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <Terminal title="proofr - write emails">
        {lines.map((line) => (
          <TypingLine
            key={line.id}
            text={line.text}
            className={cn(line.tone === "muted" && "text-muted-foreground", line.tone === "success" && "text-green-700", line.tone === "error" && "text-red-700")}
          />
        ))}
        {state === "running" && <span className="inline-block h-4 w-2 animate-pulse bg-zinc-900 align-middle" aria-hidden />}
      </Terminal>
    </div>
  );
}
