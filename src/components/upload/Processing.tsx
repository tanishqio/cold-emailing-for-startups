"use client";

import { Check, Circle, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { BlurFade } from "@/components/ui/blur-fade";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Terminal, TypingLine } from "@/components/ui/terminal";
import { TextShimmer } from "@/components/ui/text-shimmer";
import type { ExtractEvent } from "@/lib/cv/extract";
import { getPendingCv } from "@/lib/cv/pendingUpload";
import { cn } from "@/lib/utils";

// The processing page: posts the CV to /api/cv/extract and shows each step as the server
// finishes it. Nothing here is on a timer except the elapsed-time clock.
// Rendered in the browser only (see ProcessingLoader): the file lives in browser memory.

type StepId = "reading_pdf" | "found_sections" | "education" | "experience" | "skills" | "achievements" | "saving";

const STEPS: { id: StepId; label: string; active: string }[] = [
  { id: "reading_pdf", label: "Read the PDF", active: "Reading your PDF" },
  { id: "found_sections", label: "Find the sections", active: "Finding the sections" },
  { id: "education", label: "Education and grades", active: "Reading your education" },
  { id: "experience", label: "Experience and bullets", active: "Extracting your experience" },
  { id: "skills", label: "Skill keywords", active: "Collecting your skills" },
  { id: "achievements", label: "Achievements and leadership", active: "Summarising your achievements" },
  { id: "saving", label: "Save the profile", active: "Saving your profile" },
];

// Which checklist step an event finishes.
const FINISHES: Partial<Record<ExtractEvent["step"], StepId>> = {
  reading_pdf: "reading_pdf",
  found_sections: "found_sections",
  cgpa: "education",
  bullets: "experience",
  skills: "skills",
  achievements: "achievements",
  done: "saving",
};

type Line = { id: number; text: string; tone: "normal" | "muted" | "success" | "error" };

function linesFor(event: ExtractEvent): Omit<Line, "id">[] {
  switch (event.step) {
    case "reading_pdf":
      return [{ text: `> Reading PDF (${event.pages} ${event.pages === 1 ? "page" : "pages"}, ${event.chars.toLocaleString()} characters)`, tone: "normal" }];
    case "found_sections":
      return [{ text: `> Found sections: ${event.sections.join(", ") || "none"}`, tone: "normal" }];
    case "education":
      return event.count === 0
        ? [{ text: "> Education: none found", tone: "muted" }]
        : event.entries.map((e, i) => ({
            text: `${i === 0 ? "> Education: " : "             "}${[e.institution, e.degree, e.years].filter(Boolean).join(", ")}`,
            tone: "normal" as const,
          }));
    case "cgpa":
      return [{ text: event.value ? `  Grade: ${event.value}` : "  Grade: not found", tone: event.value ? "normal" : "muted" }];
    case "experience":
      return [{ text: `> Experience: ${event.count} ${event.count === 1 ? "role" : "roles"}`, tone: "normal" }];
    case "role":
      return [{ text: `  ${event.index}/${event.total} ${event.company}`, tone: "muted" }];
    case "bullets":
      return [{ text: `> Bullets: ${event.count}, each with a one-line summary`, tone: "normal" }];
    case "skills":
      return [{ text: `> Skills: ${event.count} keywords${event.sample.length ? ` (${event.sample.join(", ")}...)` : ""}`, tone: "normal" }];
    case "achievements":
      return [{ text: `> Achievements and leadership: ${event.count}${event.leadership ? ` (${event.leadership} leadership)` : ""}`, tone: "normal" }];
    case "saving":
      return [{ text: "> Saving profile", tone: "normal" }];
    case "done":
      return [{ text: `> Done in ${(event.durationMs / 1000).toFixed(1)} s`, tone: "success" }];
    case "error":
      return [{ text: `x ${event.message}`, tone: "error" }];
  }
}

type Status = "running" | "done" | "error" | "nofile";

export function Processing() {
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([]);
  const [finished, setFinished] = useState<StepId[]>([]);
  const [counts, setCounts] = useState<Partial<Record<StepId, number>>>({});
  const [failedStep, setFailedStep] = useState<StepId | null>(null);
  const [status, setStatus] = useState<Status>(() => (getPendingCv() ? "running" : "nofile"));
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const runId = useRef(0);

  const run = useCallback(async () => {
    const file = getPendingCv();
    if (!file) return;
    const id = ++runId.current;
    const lineId = { next: 0 };
    const add = (event: ExtractEvent) => {
      if (id !== runId.current) return;
      setLines((current) => [...current, ...linesFor(event).map((l) => ({ ...l, id: lineId.next++ }))]);
      const step = FINISHES[event.step];
      if (step) setFinished((current) => [...current, step]);
      if (event.step === "education") setCounts((c) => ({ ...c, education: event.count }));
      if (event.step === "bullets") setCounts((c) => ({ ...c, experience: event.count }));
      if (event.step === "skills") setCounts((c) => ({ ...c, skills: event.count }));
      if (event.step === "achievements") setCounts((c) => ({ ...c, achievements: event.count }));
      if (event.step === "found_sections") setCounts((c) => ({ ...c, found_sections: event.sections.length }));
      if (event.step === "reading_pdf") setCounts((c) => ({ ...c, reading_pdf: event.pages }));
    };

    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/cv/extract", { method: "POST", body });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "The upload was rejected.");
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const parts = buffer.split("\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          if (!part.trim()) continue;
          const event = JSON.parse(part) as ExtractEvent;
          add(event);
          if (event.step === "error") {
            setFailedStep(event.failedStep as StepId);
            setStatus("error");
            return;
          }
          if (event.step === "done") {
            setStatus("done");
            setTimeout(() => router.push("/profile?verify=1"), 600);
            return;
          }
        }
      }
      throw new Error("The connection closed before the CV was read.");
    } catch (error) {
      if (id !== runId.current) return;
      add({ step: "error", failedStep: "reading_pdf", message: (error as Error).message });
      setFailedStep((s) => s ?? "reading_pdf");
      setStatus("error");
    }
  }, [router]);

  // Start once on mount. runId ignores the events of a run that React's dev double-mount abandoned.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || status === "nofile") return;
    started.current = true;
    void run();
  }, [run, status]);

  // The elapsed-time clock (the only timer on this page).
  useEffect(() => {
    if (status !== "running") return;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [status]);

  function retry() {
    setLines([]);
    setFinished([]);
    setCounts({});
    setFailedStep(null);
    setStatus("running");
    setStartedAt(Date.now());
    setNow(Date.now());
    void run();
  }

  if (status === "nofile") {
    return (
      <div className="mx-auto max-w-[560px] space-y-4 pt-16 text-center">
        <h2 className="text-3xl font-semibold tracking-tight">No CV selected</h2>
        <p className="text-sm text-muted-foreground">The page was reloaded, so the file is gone. Pick it again to continue.</p>
        <Button asChild className="bg-brand text-white">
          <Link href="/upload">Upload your CV</Link>
        </Button>
      </div>
    );
  }

  const current = STEPS.find((s) => !finished.includes(s.id));
  const elapsed = (now - startedAt) / 1000;

  return (
    <div className="mx-auto max-w-[880px] space-y-8 pt-4">
      <BlurFade className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Reading your CV</h2>
          {status === "running" && current ? (
            <TextShimmer className="text-sm" duration={1.4}>
              {`${current.active}...`}
            </TextShimmer>
          ) : status === "done" ? (
            <p className="text-sm text-green-400">Done. Opening your profile...</p>
          ) : (
            <p className="text-sm text-red-400">Stopped at: {STEPS.find((s) => s.id === failedStep)?.label ?? "upload"}</p>
          )}
        </div>
        <span className="font-mono text-sm text-muted-foreground tabular-nums">{elapsed.toFixed(1)} s</span>
      </BlurFade>

      <div className="grid gap-6 md:grid-cols-[260px_1fr]">
        <BlurFade delay={0.05}>
          <ol className="space-y-1 rounded-xl border border-border bg-card/80 p-3 backdrop-blur">
            {STEPS.map((step) => {
              const done = finished.includes(step.id);
              const failed = status === "error" && failedStep === step.id;
              const active = status === "running" && current?.id === step.id;
              return (
                <li
                  key={step.id}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                    active && "bg-white/[0.04]",
                    done ? "text-foreground" : failed ? "text-red-400" : active ? "text-foreground" : "text-muted-foreground/70",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full border",
                      done && "bg-brand border-transparent text-white",
                      failed && "border-red-500/40 bg-red-500/10",
                      active && "border-primary",
                      !done && !failed && !active && "border-zinc-700",
                    )}
                  >
                    {done ? <Check className="size-3" strokeWidth={3} /> : failed ? <X className="size-3" /> : active ? <Circle className="size-2 animate-pulse fill-primary text-primary" /> : null}
                  </span>
                  <span className="flex-1">{step.label}</span>
                  {done && counts[step.id] !== undefined && (
                    <NumberTicker value={counts[step.id]!} className="text-xs tracking-normal text-muted-foreground" />
                  )}
                </li>
              );
            })}
          </ol>
        </BlurFade>

        <BlurFade delay={0.1} className="min-w-0 space-y-4">
          <Terminal title="proofr - extract cv">
            {lines.map((line) => (
              <TypingLine
                key={line.id}
                text={line.text}
                className={cn(
                  line.tone === "muted" && "text-muted-foreground",
                  line.tone === "success" && "text-green-400",
                  line.tone === "error" && "text-red-400",
                )}
              />
            ))}
            {status === "running" && <span className="inline-block h-4 w-2 animate-pulse bg-zinc-400 align-middle" aria-hidden />}
          </Terminal>

          {status === "error" && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={retry} className="bg-brand text-white">
                <RotateCcw /> Retry
              </Button>
              <Button asChild variant="outline">
                <Link href="/profile?verify=1">Fill manually</Link>
              </Button>
            </div>
          )}
        </BlurFade>
      </div>
    </div>
  );
}
