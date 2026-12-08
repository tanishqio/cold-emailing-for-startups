"use client";

import { Check, Copy, Download, ExternalLink as ExternalIcon, Loader2, RefreshCw, Save, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { PaperPlaneFly } from "@/components/aceternity/PaperPlane";
import { DemoNote } from "@/components/DemoNote";
import { FactChip } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { AI_OFF, DEMO_MODE } from "@/lib/demoMode";
import type { ShownEmail } from "@/lib/emailLabel";
import type { DraftView } from "@/lib/emails/drafts";
import { DEFAULT_FORMAT, EMAIL_FORMATS, FORMATS, formatOf, type EmailFormat } from "@/lib/emails/formats";
import { generateDraft } from "@/lib/emails/generateClient";
import { partialJsonString } from "@/lib/emails/partialJson";
import { testSubject } from "@/lib/emails/testSubject";
import type { FounderSource } from "@/lib/founderSource";
import { DRAFT_KIND_LABELS, SHOWN_DRAFT_KINDS, type DraftKind } from "@/lib/outreach/status";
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
  onChanged: () => void; // reload after a draft was created, saved or sent
  testSend: TestSendConfig;
  autoGenerate: boolean;
  // The page's Next button saves edits first through this.
  registerSave?: (save: () => Promise<boolean>) => void;
};

function words(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

// The email for one founder: First email or Follow-up, the format to write the first email in,
// the subject and body to edit, and test sends (only ever to the user, never the founder).
export function DraftEditor({ founder, drafts, kind, onKindChange, onChanged, testSend, autoGenerate, registerSave }: Props) {
  const draft = drafts.find((d) => d.kind === kind) ?? null;
  const [subject, setSubject] = useState(draft?.subject ?? "");
  const [body, setBody] = useState(draft?.body ?? "");
  const [streamRaw, setStreamRaw] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState<"save" | "send" | null>(null);
  const [flight, setFlight] = useState(0);
  const usedFormat = draft && kind === "initial" ? formatOf(draft.body) : null;
  const [format, setFormat] = useState<EmailFormat>(usedFormat ?? DEFAULT_FORMAT);
  const autoStarted = useRef(false);

  // Show the stored draft whenever the kind or the saved draft changes
  // (state adjusted during render, React's pattern for "reset state when a prop changes").
  const draftKey = `${kind}:${draft?.id ?? "none"}:${draft?.updatedAt ?? ""}`;
  const [shownKey, setShownKey] = useState(draftKey);
  if (shownKey !== draftKey) {
    setShownKey(draftKey);
    setSubject(draft?.subject ?? "");
    setBody(draft?.body ?? "");
    if (usedFormat) setFormat(usedFormat);
  }

  const dirty = !!draft && (subject !== draft.subject || body !== draft.body);
  const streaming = streamRaw !== null;

  async function generate(target: DraftKind, withFormat: EmailFormat = format) {
    if (dirty && !window.confirm("Replace your edits with a new draft?")) return;
    setStreamRaw("");
    setProblems([]);
    try {
      const { draft: saved, problems: found } = await generateDraft({ founderId: founder.id, kind: target, format: withFormat, onToken: setStreamRaw });
      setSubject(saved.subject);
      setBody(saved.body);
      setProblems(found);
      if (saved.model === "template") toast.info("Used the fact-only template", { description: "The model's draft did not pass the fact check." });
      onChanged();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setStreamRaw(null);
    }
  }

  // Opened with &write=1: write the first email straight away (the streaming moment).
  useEffect(() => {
    if (autoGenerate && !draft && !autoStarted.current) {
      autoStarted.current = true;
      void generate(kind);
    }
  }, [autoGenerate, draft, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(quiet = false): Promise<boolean> {
    if (!draft) return true;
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

  useEffect(() => {
    registerSave?.(() => save(true));
  }); // every render, so the page always calls the latest save (with the latest edits)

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
  const formatChanged = kind === "initial" && !!draft && usedFormat !== format;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 border-b border-border">
        {SHOWN_DRAFT_KINDS.map((k) => {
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
              {exists && <span className="ml-1.5 inline-block size-1.5 rounded-full bg-foreground align-middle" aria-label="has a draft" />}
            </button>
          );
        })}
      </div>

      {kind === "initial" && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Which format would you like to send?</legend>
          <div className="flex flex-wrap gap-1.5">
            {EMAIL_FORMATS.map((f) => {
              const info = FORMATS[f];
              const active = format === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormat(f)}
                  disabled={streaming}
                  aria-pressed={active}
                  className={cn(
                    "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                    active ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-zinc-400",
                  )}
                >
                  {info.label}
                  {info.recommended && (
                    <span className={cn("rounded-full px-1.5 py-px text-[10px] font-medium", active ? "bg-background/20" : "bg-zinc-100 text-muted-foreground")}>
                      Recommended
                    </span>
                  )}
                  {usedFormat === f && !active && <span className="text-[10px] text-muted-foreground">in use</span>}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            {FORMATS[format].when} It ends with: <span className="text-foreground/80 italic">&ldquo;{FORMATS[format].ask}&rdquo;</span>
          </p>
        </fieldset>
      )}

      {!draft && !streaming ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border bg-card p-8">
          <p className="text-sm text-muted-foreground">
            {kind === "initial"
              ? `No email yet. It is written from the facts you share with ${founder.name}.`
              : "A short, polite follow-up for day 3, if there is no reply."}
          </p>
          <Button onClick={() => generate(kind)} disabled={AI_OFF}>
            <Sparkles /> Write {kind === "initial" ? "email" : "follow-up"}
          </Button>
          <DemoNote ai />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <label className="block border-b border-border px-5 py-3">
            <span className="block text-xs text-muted-foreground">Subject</span>
            <input
              value={shownSubject}
              onChange={(e) => setSubject(e.target.value)}
              readOnly={streaming}
              className="w-full bg-transparent text-[15px] font-medium outline-none"
              aria-label="Subject"
            />
          </label>
          {streaming && <p className="animate-pulse px-5 pt-3 text-sm text-muted-foreground">Writing from what you have in common...</p>}
          <textarea
            value={shownBody}
            onChange={(e) => setBody(e.target.value)}
            readOnly={streaming}
            rows={16}
            aria-label="Body"
            className="block min-h-80 w-full resize-y bg-transparent px-5 py-4 text-[15px] leading-relaxed outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-2 text-xs text-muted-foreground">
            <span>{words(shownBody)} words</span>
            {draft && !streaming && (
              <span>
                {draft.model === "template"
                  ? `Fact-only template${problems[0] ? `, because ${problems[0]}` : ""}`
                  : `Written by ${draft.model}, facts checked`}
                {draft.status === "test_sent" && " · Test sent"}
                {draft.status === "edited" && " · Edited by you"}
              </span>
            )}
          </div>
        </div>
      )}

      {draft && !streaming && draft.factsUsed.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Uses:</span>
          {draft.factsUsed.map((f) => (
            <FactChip key={`${f.kind}-${f.label}`} fact={f} />
          ))}
        </div>
      )}

      {(draft || streaming) && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={formatChanged ? "default" : "outline"} onClick={() => generate(kind)} disabled={AI_OFF || streaming || busy !== null}>
            {streaming ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {formatChanged ? `Rewrite as ${FORMATS[format].label}` : "Regenerate"}
          </Button>
          <Button variant="outline" onClick={() => save()} disabled={!dirty || streaming || busy !== null}>
            {busy === "save" ? <Loader2 className="animate-spin" /> : dirty ? <Save /> : <Check />} {dirty ? "Save" : "Saved"}
          </Button>
          <Button variant="outline" onClick={copy} disabled={streaming || !body}>
            <Copy /> Copy
          </Button>
          <div className="relative ml-auto flex flex-wrap gap-2">
            <PaperPlaneFly flightKey={flight} />
            {testSend.smtpConfigured ? (
              <Button variant="outline" onClick={() => recordTestSend("smtp")} disabled={DEMO_MODE || !draft || streaming || busy !== null}>
                {busy === "send" ? <Loader2 className="animate-spin" /> : <Send />} Send test to myself
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => recordTestSend("mailto")} disabled={DEMO_MODE || !draft || streaming || busy !== null}>
                  <ExternalIcon /> Open in mail app
                </Button>
                <Button variant="outline" onClick={() => recordTestSend("eml")} disabled={DEMO_MODE || !draft || streaming || busy !== null}>
                  {busy === "send" ? <Loader2 className="animate-spin" /> : <Download />} Download .eml
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
