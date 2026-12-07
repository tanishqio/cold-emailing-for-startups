import { BadgeCheck, Briefcase, CircleDashed, Code2, GraduationCap, HelpCircle, Inbox, Layers, MailX, MapPin, UserRound, type LucideIcon } from "lucide-react";
import type { FounderSource } from "@/lib/founderSource";
import { displayTerm } from "@/lib/matching/display";
import { EMAIL_BADGE_LABELS, type EmailBadge as EmailBadgeKind } from "@/lib/emailLabel";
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

const EMAIL_STYLES: Record<EmailBadgeKind, { className: string; Icon: LucideIcon; title: string }> = {
  verified: { className: "border-green-500/20 bg-green-500/10 text-green-400", Icon: BadgeCheck, title: "Published, or the mail server confirmed it" },
  probable: { className: "border-amber-500/20 bg-amber-500/10 text-amber-300", Icon: CircleDashed, title: "Likely right, not fully proven" },
  guess: { className: "border-border bg-muted text-muted-foreground", Icon: HelpCircle, title: "Built from the company's email pattern, not checked" },
  company: { className: "border-border bg-background text-foreground", Icon: Inbox, title: "The company's shared inbox, not the founder's own address" },
  none: { className: "border-border bg-muted text-muted-foreground", Icon: MailX, title: "No email found yet" },
};

// Verified (high), Probable (medium), Guess (low), or Company inbox when the founder has no email.
export function EmailBadge({ badge }: { badge: EmailBadgeKind }) {
  const { className, Icon, title } = EMAIL_STYLES[badge];
  return (
    <span className={cn(PILL, className)} title={title}>
      <Icon className="size-3" /> {EMAIL_BADGE_LABELS[badge]}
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
