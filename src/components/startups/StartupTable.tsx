import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { FlagBadges } from "@/components/FlagBadges";
import { StatusBadge } from "@/components/StatusBadge";
import type { StartupListItem } from "@/lib/startups/listStartups";

// The startups as a data grid card (ReUI style): sticky header, quiet rows, hover highlight.
// filtered: a search or status filter is set, so an empty list means "nothing matches", not "no data".
export function StartupTable({ startups, filtered = false }: { startups: StartupListItem[]; filtered?: boolean }) {
  if (startups.length === 0) {
    return (
      <EmptyState>
        {filtered ? "No startups match this search or status." : "There are no startups yet. Run npm run db:seed to import the list."}
      </EmptyState>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="max-h-[70vh] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border bg-card text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Domain</th>
              <th className="px-4 py-3 font-medium">Sector</th>
              <th className="px-4 py-3 font-medium">City</th>
              <th className="px-4 py-3 font-medium">Country</th>
              <th className="px-4 py-3 text-right font-medium">Founders</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {startups.map((s) => (
              <tr key={s.id} className="border-b border-border last:border-0 hover:bg-zinc-50">
                <td className="px-4 py-3">
                  <Link href={`/startups/${s.id}`} className="font-medium hover:underline">
                    {s.name}
                  </Link>
                  {s.flags.length > 0 && (
                    <div className="mt-1">
                      <FlagBadges flags={s.flags} />
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{s.domain ?? "not found yet"}</td>
                <td className="px-4 py-3">{s.sector ?? <span className="text-muted-foreground">-</span>}</td>
                <td className="px-4 py-3">{s.city ?? <span className="text-muted-foreground">-</span>}</td>
                <td className="px-4 py-3">{s.country ?? <span className="text-muted-foreground">-</span>}</td>
                <td className="px-4 py-3 text-right tabular-nums">{s.founderCount}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={s.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">{startups.length} startups</p>
    </div>
  );
}
