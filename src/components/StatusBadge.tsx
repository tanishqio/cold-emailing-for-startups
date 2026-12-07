import type { StartupStatus } from "@/lib/startups/status";

const STYLES: Record<StartupStatus, string> = {
  imported: "border border-border bg-muted text-muted-foreground",
  domain_found: "border border-border bg-background text-foreground",
  enriched: "border border-amber-200 bg-amber-50 text-amber-700",
  emails_found: "border border-green-200 bg-green-50 text-green-700",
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
