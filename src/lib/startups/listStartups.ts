import { db } from "@/lib/db";
import { engineFlags, startupStatus, type StartupStatus } from "@/lib/startups/status";

export type StartupListItem = {
  id: string;
  name: string;
  domain: string | null;
  sector: string | null;
  city: string | null;
  stage: string | null;
  country: string | null;
  flags: string[];
  founderCount: number;
  status: StartupStatus;
};

export async function listStartups(filter: { q?: string; status?: StartupStatus }): Promise<StartupListItem[]> {
  const rows = await db.startup.findMany({
    where: filter.q ? { name: { contains: filter.q, mode: "insensitive" } } : undefined,
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      domain: true,
      sector: true,
      city: true,
      stage: true,
      country: true,
      engineNote: true,
      description: true,
      founders: { select: { emails: { where: { isPrimary: true }, select: { id: true }, take: 1 } } },
    },
  });

  const items = rows.map((row) => ({
    id: row.id,
    name: row.name,
    domain: row.domain,
    sector: row.sector,
    city: row.city,
    stage: row.stage,
    country: row.country,
    flags: engineFlags(row.engineNote),
    founderCount: row.founders.length,
    status: startupStatus({
      domain: row.domain,
      description: row.description,
      founderCount: row.founders.length,
      hasPrimaryEmail: row.founders.some((f) => f.emails.length > 0),
    }),
  }));

  return filter.status ? items.filter((item) => item.status === filter.status) : items;
}
