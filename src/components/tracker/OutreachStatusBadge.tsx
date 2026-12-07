import { OUTREACH_LABELS, type OutreachStatus } from "@/lib/outreach/status";
import { cn } from "@/lib/utils";

// Green = the founder answered, amber = waiting on you (follow-up due), grey = everything else.
const STYLES: Record<OutreachStatus, string> = {
  not_contacted: "border-border bg-muted text-muted-foreground",
  test_sent: "border-border bg-background text-foreground",
  sent: "border-border bg-background text-foreground",
  follow_up_due: "border-amber-500/20 bg-amber-500/10 text-amber-300",
  replied: "border-green-500/20 bg-green-500/10 text-green-400",
  meeting: "border-green-500/20 bg-green-500/10 text-green-400",
  closed: "border-border bg-muted text-muted-foreground",
};

export function OutreachStatusBadge({ status }: { status: OutreachStatus }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", STYLES[status])}>
      {OUTREACH_LABELS[status]}
    </span>
  );
}
