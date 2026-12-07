import { BadgeCheck, CircleDashed, MailX } from "lucide-react";
import type { FounderSourceLabel } from "@/lib/founderSource";
import { displayTerm } from "@/lib/matching/display";
import type { EmailBadge as EmailBadgeKind } from "@/lib/matching/getMatches";
import type { MatchLabel, SharedFact } from "@/lib/matching/types";
import { cn } from "@/lib/utils";

// Small pills used across People, Emails and Tracker. Green and amber are only used here (status).

const PILL = "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium";

export function FounderSourceBadge({ source }: { source: FounderSourceLabel }) {
  return (
    <span className={cn(PILL, "border-border bg-white text-muted-foreground")} title="Where this person was found">
      {source}
    </span>
  );
}

export function EmailBadge({ badge }: { badge: EmailBadgeKind }) {
  if (badge === "verified")
    return (
      <span className={cn(PILL, "border-green-200 bg-green-50 text-green-700")}>
        <BadgeCheck className="size-3" /> Verified
      </span>
    );
  if (badge === "likely")
    return (
      <span className={cn(PILL, "border-amber-200 bg-amber-50 text-amber-700")}>
        <CircleDashed className="size-3" /> Likely
      </span>
    );
  return (
    <span className={cn(PILL, "border-border bg-muted text-muted-foreground")}>
      <MailX className="size-3" /> No email yet
    </span>
  );
}

export function MatchLabelBadge({ label }: { label: MatchLabel }) {
  const style =
    label === "Strong"
      ? "border-foreground bg-foreground text-white"
      : label === "Good"
        ? "border-border bg-white text-foreground"
        : "border-border bg-muted text-muted-foreground";
  return <span className={cn(PILL, style)}>{label} match</span>;
}

const FACT_ICON: Record<SharedFact["kind"], string> = {
  college: "🎓",
  company: "💼",
  skill: "🧠",
  sector: "🧠",
  role: "👤",
  location: "📍",
};

export function factText(fact: SharedFact): string {
  if (fact.kind === "company") return `ex-${fact.label}`;
  if (fact.kind === "skill" && fact.detail) return `${fact.label} → ${displayTerm(fact.detail)}`;
  return fact.label;
}

export function FactChip({ fact }: { fact: SharedFact }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-2.5 py-1 text-xs text-foreground">
      <span aria-hidden>{FACT_ICON[fact.kind]}</span>
      {factText(fact)}
    </span>
  );
}
