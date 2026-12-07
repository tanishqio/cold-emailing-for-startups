import { BadgeCheck, Briefcase, CircleDashed, Code2, GraduationCap, Layers, MailX, MapPin, UserRound, type LucideIcon } from "lucide-react";
import type { FounderSource } from "@/lib/founderSource";
import { displayTerm } from "@/lib/matching/display";
import type { EmailBadge as EmailBadgeKind } from "@/lib/matching/getMatches";
import type { MatchLabel, SharedFact } from "@/lib/matching/types";
import { cn } from "@/lib/utils";

// Small pills used across People, Emails and Tracker. Green and amber are only used here (status).

const PILL = "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium";

// The one founder badge: where the engine found the person (Founder.foundVia), plus a
// "Likely" chip when only one source named them (Founder.confidence = likely).
export function FounderSourceBadge({ source }: { source: FounderSource }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn(PILL, "border-border bg-background text-muted-foreground")} title="Where this person was found">
        {source.label}
      </span>
      {source.likely && (
        <span className={cn(PILL, "border-amber-500/20 bg-amber-500/10 text-amber-300")} title="Only one source names this person as a founder">
          Likely
        </span>
      )}
    </span>
  );
}

export function EmailBadge({ badge }: { badge: EmailBadgeKind }) {
  if (badge === "verified")
    return (
      <span className={cn(PILL, "border-green-500/20 bg-green-500/10 text-green-400")}>
        <BadgeCheck className="size-3" /> Verified
      </span>
    );
  if (badge === "likely")
    return (
      <span className={cn(PILL, "border-amber-500/20 bg-amber-500/10 text-amber-300")}>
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
      ? "border-transparent bg-brand text-white"
      : label === "Good"
        ? "border-border bg-background text-foreground"
        : "border-border bg-muted text-muted-foreground";
  return <span className={cn(PILL, style)}>{label} match</span>;
}

const FACT_ICON: Record<SharedFact["kind"], LucideIcon> = {
  college: GraduationCap,
  company: Briefcase,
  skill: Code2,
  sector: Layers,
  role: UserRound,
  location: MapPin,
};

export function factText(fact: SharedFact): string {
  if (fact.kind === "company") return `ex-${fact.label}`;
  if (fact.kind === "skill" && fact.detail) return `${fact.label} → ${displayTerm(fact.detail)}`;
  return fact.label;
}

export function FactChip({ fact }: { fact: SharedFact }) {
  const Icon = FACT_ICON[fact.kind];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs text-foreground">
      <Icon className="size-3 text-muted-foreground" strokeWidth={2} aria-hidden />
      {factText(fact)}
    </span>
  );
}
