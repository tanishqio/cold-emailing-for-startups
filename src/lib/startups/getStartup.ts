import { db } from "@/lib/db";
import { PRIMARY_EMAIL_QUERY, primaryEmailOf } from "@/lib/startups/maskEmail";
import { startupStatus } from "@/lib/startups/status";

export async function getStartup(id: string) {
  const startup = await db.startup.findUnique({
    where: { id },
    include: {
      founders: {
        orderBy: { name: "asc" },
        include: { education: true, experience: true, emails: PRIMARY_EMAIL_QUERY },
      },
    },
  });
  if (!startup) return null;

  const founders = startup.founders.map(({ emails, ...founder }) => ({
    ...founder,
    primaryEmail: primaryEmailOf(emails),
  }));

  return {
    id: startup.id,
    name: startup.name,
    domain: startup.domain,
    website: startup.website,
    sector: startup.sector,
    stage: startup.stage,
    city: startup.city,
    foundedYear: startup.foundedYear,
    investors: startup.investors,
    description: startup.description,
    whyIWantToWorkHere: startup.whyIWantToWorkHere,
    hiring: startup.hiring,
    sourceUrls: startup.sourceUrls,
    status: startupStatus({
      domain: startup.domain,
      description: startup.description,
      founderCount: founders.length,
      hasPrimaryEmail: founders.some((f) => f.primaryEmail !== null),
    }),
    founders,
  };
}

export type StartupDetail = NonNullable<Awaited<ReturnType<typeof getStartup>>>;
