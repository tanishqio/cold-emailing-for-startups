import { OUTREACH_LABELS, type OutreachStatus } from "@/lib/outreach/status";
import { cn } from "@/lib/utils";

// Green = the founder answered, amber = waiting on you (follow-up due), grey = everything else.
const STYLES: Record<OutreachStatus, string> = {
  not_contacted: "border-border bg-muted text-muted-foreground",
  test_sent: "border-border bg-background text-foreground",
  sent: "border-border bg-background text-foreground",
  follow_up_due: "border-amber-200 bg-amber-50 text-amber-700",
  replied: "border-green-200 bg-green-50 text-green-700",
  meeting: "border-green-200 bg-green-50 text-green-700",
  closed: "border-border bg-muted text-muted-foreground",
};

export function OutreachStatusBadge({ status }: { status: OutreachStatus }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", STYLES[status])}>
      {OUTREACH_LABELS[status]}
    </span>
  );
}
