import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { FlagBadges } from "@/components/FlagBadges";
import { StatusBadge } from "@/components/StatusBadge";
import type { StartupListItem } from "@/lib/startups/listStartups";

export function StartupTable({ startups }: { startups: StartupListItem[] }) {
  if (startups.length === 0) {
    return <EmptyState>No startups match. If the list is empty, run npm run db:seed.</EmptyState>;
  }

  return (
    <div className="overflow-x-auto">
      <p className="mb-2 text-sm text-gray-500">{startups.length} startups</p>
      <table className="w-full text-left text-sm">
        <thead className="border-b border-gray-200 text-gray-500">
          <tr>
            <th className="py-2 pr-3 font-medium">Name</th>
            <th className="py-2 pr-3 font-medium">Domain</th>
            <th className="py-2 pr-3 font-medium">Sector</th>
            <th className="py-2 pr-3 font-medium">City</th>
            <th className="py-2 pr-3 font-medium">Country</th>
            <th className="py-2 pr-3 font-medium">Founders</th>
            <th className="py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {startups.map((s) => (
            <tr key={s.id} className="border-b border-gray-100 hover:bg-gray-50">
              <td className="py-2 pr-3">
                <Link href={`/startups/${s.id}`} className="font-medium text-blue-700 underline">
                  {s.name}
                </Link>
                <div className="mt-1">
                  <FlagBadges flags={s.flags} />
                </div>
              </td>
              <td className="py-2 pr-3">{s.domain ?? <span className="text-gray-400">not found yet</span>}</td>
              <td className="py-2 pr-3">{s.sector ?? <span className="text-gray-400">-</span>}</td>
              <td className="py-2 pr-3">{s.city ?? <span className="text-gray-400">-</span>}</td>
              <td className="py-2 pr-3">{s.country ?? <span className="text-gray-400">-</span>}</td>
              <td className="py-2 pr-3">{s.founderCount}</td>
              <td className="py-2">
                <StatusBadge status={s.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
