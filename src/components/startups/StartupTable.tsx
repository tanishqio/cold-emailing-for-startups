"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { FlagBadges } from "@/components/FlagBadges";
import { StatusBadge } from "@/components/StatusBadge";
import { CompanyLogo, SegmentSteps, TableFrame, Td, Th, Tr } from "@/components/table/DataTable";
import type { StartupListItem } from "@/lib/startups/listStartups";
import { STARTUP_STATUSES } from "@/lib/startups/status";

// The startups as a data table: logo and name, website, sector, city, founders found, and how far
// the engine has got (three steps: domain, details, emails).
// filtered: a search or status filter is set, so an empty list means "nothing matches", not "no data".
export function StartupTable({ startups, filtered = false }: { startups: StartupListItem[]; filtered?: boolean }) {
  const router = useRouter();

  if (startups.length === 0) {
    return (
      <EmptyState>
        {filtered ? "No startups match this search or status." : "There are no startups yet. Run npm run db:seed to import the list."}
      </EmptyState>
    );
  }

  return (
    <TableFrame>
      <thead>
        <tr>
          <Th>Company</Th>
          <Th>Website</Th>
          <Th>Sector</Th>
          <Th>City</Th>
          <Th className="text-right">Founders</Th>
          <Th>Engine</Th>
          <Th>Status</Th>
        </tr>
      </thead>
      <tbody>
        {startups.map((s) => (
          <Tr key={s.id} onClick={() => router.push(`/startups/${s.id}`)} className="cursor-pointer">
            <Td>
              <span className="flex items-center gap-2.5">
                <CompanyLogo name={s.name} domain={s.domain} />
                <Link href={`/startups/${s.id}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline">
                  {s.name}
                </Link>
              </span>
              {s.flags.length > 0 && (
                <span className="mt-1 flex flex-wrap gap-1 pl-7">
                  <FlagBadges flags={s.flags} />
                </span>
              )}
            </Td>
            <Td>
              {s.domain ? (
                <a
                  href={`https://${s.domain}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
                >
                  {s.domain}
                </a>
              ) : (
                <span className="text-muted-foreground/60">not found yet</span>
              )}
            </Td>
            <Td className="text-muted-foreground">{s.sector ?? "-"}</Td>
            <Td className="text-muted-foreground">{s.city ?? "-"}</Td>
            <Td className="text-right tabular-nums">{s.founderCount}</Td>
            <Td>
              <SegmentSteps done={STARTUP_STATUSES.indexOf(s.status)} total={STARTUP_STATUSES.length - 1} label={`Engine progress: ${s.status}`} />
            </Td>
            <Td>
              <StatusBadge status={s.status} />
            </Td>
          </Tr>
        ))}
      </tbody>
    </TableFrame>
  );
}
