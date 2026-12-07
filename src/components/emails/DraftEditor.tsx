"use client";

import { Copy, Download, ExternalLink as ExternalIcon, Loader2, RefreshCw, Save, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { PaperPlaneFly } from "@/components/aceternity/PaperPlane";
import { DemoNote } from "@/components/DemoNote";
import { EmailBadge, FactChip, FounderSourceBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { Textarea } from "@/components/ui/textarea";
import { DEMO_MODE } from "@/lib/demoMode";
import type { ShownEmail } from "@/lib/emailLabel";
import type { DraftView } from "@/lib/emails/drafts";
import { partialJsonString } from "@/lib/emails/partialJson";
import { testSubject } from "@/lib/emails/testSubject";
import type { FounderSource } from "@/lib/founderSource";
import { DRAFT_KINDS, DRAFT_KIND_LABELS, type DraftKind } from "@/lib/outreach/status";
import { cn } from "@/lib/utils";

export type EditorFounder = {
  id: string;
  name: string;
  role: string;
  startupName: string;
  source: FounderSource;
  email: ShownEmail;
};

export type TestSendConfig = { smtpConfigured: boolean; recipient: string | null; demoMode: boolean };

type Props = {
  founder: EditorFounder;
  drafts: DraftView[];
  kind: DraftKind;
  onKindChange: (kind: DraftKind) => void;
  onChanged: () => void; // reload the list after a draft was created, saved or sent
  testSend: TestSendConfig;
  autoGenerate: boolean;
};

function words(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

export function DraftEditor({ founder, drafts, kind, onKindChange, onChanged, testSend, autoGenerate }: Props) {
  const draft = drafts.find((d) => d.kind === kind) ?? null;
  const [subject, setSubject] = useState(draft?.subject ?? "");
  const [body, setBody] = useState(draft?.body ?? "");
  const [streamRaw, setStreamRaw] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState<"save" | "send" | null>(null);
  const [flight, setFlight] = useState(0);
  const autoStarted = useRef(false);

  // Show the stored draft whenever the kind or the saved draft changes
  // (state adjusted during render, React's pattern for "reset state when a prop changes").
  const draftKey = `${kind}:${draft?.id ?? "none"}:${draft?.updatedAt ?? ""}`;
  const [shownKey, setShownKey] = useState(draftKey);
  if (shownKey !== draftKey) {
    setShownKey(draftKey);
    setSubject(draft?.subject ?? "");
    setBody(draft?.body ?? "");
  }

  const dirty = !!draft && (subject !== draft.subject || body !== draft.body);
  const streaming = streamRaw !== null;

  async function generate(target: DraftKind) {
    if (dirty && !window.confirm("Replace your edits with a new draft?")) return;
    setStreamRaw("");
    setProblems([]);
    try {
      const response = await fetch("/api/emails/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ founderId: founder.id, kind: target }),
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Could not write the email.");
      }
      // The server streams JSON lines: tokens while the model writes, then the checked draft.
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let raw = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.type === "token") {
            raw += event.text;
            setStreamRaw(raw);
          } else if (event.type === "done") {
            const saved = event.draft as DraftView;
            setSubject(saved.subject);
            setBody(saved.body);
            setProblems(event.problems ?? []);
            if (saved.model === "template") toast.info("Used the fact-only template", { description: "The model's draft did not pass the fact check." });
            onChanged();
          } else if (event.type === "error") {
            throw new Error(event.error);
          }
        }
      }
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setStreamRaw(null);
    }
  }

  // Open with ?founder=...: write the first email straight away (the streaming moment).
  useEffect(() => {
    if (autoGenerate && !draft && !autoStarted.current) {
      autoStarted.current = true;
      void generate(kind);
    }
  }, [autoGenerate, draft, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(quiet = false): Promise<boolean> {
    if (!draft) return false;
    if (!dirty) return true;
    setBusy("save");
    try {
      const response = await fetch(`/api/emails/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, body }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save.");
      if (!quiet) toast.success("Draft saved");
      onChanged();
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function recordTestSend(method: "smtp" | "eml" | "mailto") {
    if (!draft) return;
    setBusy("send");
    try {
      if (!(await save(true))) return;
      if (method === "eml") {
        const link = document.createElement("a");
        link.href = `/api/emails/${draft.id}/eml`;
        link.download = "";
        link.click();
      }
      if (method === "mailto") {
        // Only ever the user's own address (blank in the hosted demo). Never the founder's.
        const to = testSend.demoMode ? "" : (testSend.recipient ?? "");
        window.location.href = `mailto:${to}?subject=${encodeURIComponent(testSubject(founder.name, subject))}&body=${encodeURIComponent(body)}`;
      }
      const response = await fetch(`/api/emails/${draft.id}/test-send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Test send failed.");
      setFlight((n) => n + 1);
      const due = data.nextFollowUpAt ? new Date(data.nextFollowUpAt).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : null;
      toast.success(method === "smtp" ? `Test sent to ${testSend.recipient}` : "Test recorded", {
        description: due ? `Follow-up due ${due}. Tracked on the Tracker page.` : "Tracked on the Tracker page.",
      });
      onChanged();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function copy() {
    navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`).then(
      () => toast.success("Copied to clipboard"),
      () => toast.error("Could not copy"),
    );
  }

  const shownSubject = streaming ? partialJsonString(streamRaw ?? "", "subject") : subject;
  const shownBody = streaming ? partialJsonString(streamRaw ?? "", "body") : body;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{founder.name}</h2>
          <p className="text-sm text-muted-foreground">
            {founder.role} · {founder.startupName}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1 text-xs text-muted-foreground">
          <FounderSourceBadge source={founder.source} />
          <span className="flex items-center gap-1.5">
            {founder.email.badge === "company" ? "Company inbox" : "Founder email"} (never sent to): {founder.email.address ?? "not found yet"}
            <EmailBadge badge={founder.email.badge} />
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-border">
        {DRAFT_KINDS.map((k) => {
          const exists = drafts.some((d) => d.kind === k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => onKindChange(k)}
              disabled={streaming}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-sm transition-colors",
                k === kind ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {DRAFT_KIND_LABELS[k]}
              {exists && <span className="ml-1.5 inline-block size-1.5 rounded-full bg-primary align-middle" aria-label="has a draft" />}
            </button>
          );
        })}
      </div>

      {!draft && !streaming ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border bg-card p-8">
          <p className="text-sm text-muted-foreground">
            {kind === "initial"
              ? "No email yet. It is written from the facts you share with this founder."
              : "A shorter, polite follow-up that adds one new detail."}
          </p>
          <Button onClick={() => generate(kind)} disabled={DEMO_MODE}>
            <Sparkles /> Write {kind === "initial" ? "email" : DRAFT_KIND_LABELS[kind].split(" (")[0].toLowerCase()}
          </Button>
          <DemoNote />
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          {streaming && (
            <TextShimmer className="text-sm" duration={1.4}>
              Writing from what you have in common...
            </TextShimmer>
          )}
          <label className="block space-y-1.5">
            <span className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">Subject</span>
            <Input value={shownSubject} onChange={(e) => setSubject(e.target.value)} readOnly={streaming} className="bg-background" />
          </label>
          <label className="block space-y-1.5">
            <span className="flex justify-between text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              Body <span className="tracking-normal normal-case">{words(shownBody)} words</span>
            </span>
            <Textarea
              value={shownBody}
              onChange={(e) => setBody(e.target.value)}
              readOnly={streaming}
              rows={13}
              className="min-h-72 bg-background leading-relaxed"
            />
          </label>

          {draft && !streaming && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">This email uses:</span>
                {draft.factsUsed.length === 0 ? (
                  <span className="text-xs text-muted-foreground">no shared facts (none found for this founder)</span>
                ) : (
                  draft.factsUsed.map((f) => <FactChip key={`${f.kind}-${f.label}`} fact={f} />)
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {draft.model === "template"
                  ? `Built from your facts only (template), because ${problems[0] ?? "the model's draft did not pass the fact check"}.`
                  : `Written by ${draft.model} and checked: every college, company and number is in your CV or the founder's data.`}
                {draft.status === "test_sent" && " · Test sent."}
                {draft.status === "edited" && " · Edited by you."}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <Button variant="outline" onClick={() => generate(kind)} disabled={DEMO_MODE || streaming || busy !== null}>
              {streaming ? <Loader2 className="animate-spin" /> : <RefreshCw />} Regenerate
            </Button>
            <Button variant="outline" onClick={() => save()} disabled={!dirty || streaming || busy !== null}>
              {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />} Save
            </Button>
            <Button variant="outline" onClick={copy} disabled={streaming || !body}>
              <Copy /> Copy
            </Button>
            <div className="relative ml-auto flex flex-wrap gap-2">
              <PaperPlaneFly flightKey={flight} />
              {testSend.smtpConfigured ? (
                <Button onClick={() => recordTestSend("smtp")} disabled={DEMO_MODE || !draft || streaming || busy !== null}>
                  {busy === "send" ? <Loader2 className="animate-spin" /> : <Send />} Send test to myself
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={() => recordTestSend("mailto")} disabled={DEMO_MODE || !draft || streaming || busy !== null}>
                    <ExternalIcon /> Open in mail app
                  </Button>
                  <Button onClick={() => recordTestSend("eml")} disabled={DEMO_MODE || !draft || streaming || busy !== null}>
                    {busy === "send" ? <Loader2 className="animate-spin" /> : <Download />} Download .eml
                  </Button>
                </>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {testSend.smtpConfigured
              ? `Test sends go only to ${testSend.recipient}, with the subject starting "[TEST → ${founder.name}]".`
              : "SMTP is not set up (SMTP_* and TEST_RECIPIENT in .env), so the test is a .eml file or your own mail app. Never the founder."}
          </p>
        </div>
      )}
    </div>
  );
}
