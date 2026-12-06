import type { StartupStatus } from "@/lib/startups/status";

const STYLES: Record<StartupStatus, string> = {
  imported: "bg-gray-100 text-gray-700",
  domain_found: "bg-blue-100 text-blue-800",
  enriched: "bg-amber-100 text-amber-800",
  emails_found: "bg-green-100 text-green-800",
};

export const STATUS_LABELS: Record<StartupStatus, string> = {
  imported: "Imported",
  domain_found: "Domain found",
  enriched: "Enriched",
  emails_found: "Emails found",
};

export function StatusBadge({ status }: { status: StartupStatus }) {
  return (
    <span className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
