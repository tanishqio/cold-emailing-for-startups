import type { StartupStatus } from "@/lib/startups/status";

const STYLES: Record<StartupStatus, string> = {
  imported: "border border-border bg-muted text-muted-foreground",
  domain_found: "border border-border bg-background text-foreground",
  enriched: "border border-amber-500/20 bg-amber-500/10 text-amber-300",
  emails_found: "border border-green-500/20 bg-green-500/10 text-green-400",
};

export const STATUS_LABELS: Record<StartupStatus, string> = {
  imported: "Imported",
  domain_found: "Domain found",
  enriched: "Enriched",
  emails_found: "Emails found",
};

export function StatusBadge({ status }: { status: StartupStatus }) {
  return (
    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
