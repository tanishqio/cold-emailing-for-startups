import { db } from "@/lib/db";
import { maskEmail, PRIMARY_EMAIL_QUERY, primaryEmailOf } from "@/lib/startups/maskEmail";
import { engineFlags, startupStatus } from "@/lib/startups/status";

export async function getStartup(id: string) {
  const startup = await db.startup.findUnique({
    where: { id },
    include: {
      founders: {
        orderBy: { name: "asc" },
        include: { education: true, experience: true, emails: PRIMARY_EMAIL_QUERY },
      },
      // Only the latest DNS check is shown.
      domainChecks: { orderBy: { checkedAt: "desc" }, take: 1 },
    },
  });
  if (!startup) return null;

  const founders = startup.founders.map(({ emails, ...founder }) => ({
    ...founder,
    primaryEmail: primaryEmailOf(emails),
  }));
  const check = startup.domainChecks[0];

  return {
    id: startup.id,
    name: startup.name,
    domain: startup.domain,
    website: startup.website,
    sector: startup.sector,
    stage: startup.stage,
    city: startup.city,
    country: startup.country,
    foundedYear: startup.foundedYear,
    investors: startup.investors,
    description: startup.description,
    whyIWantToWorkHere: startup.whyIWantToWorkHere,
    hiring: startup.hiring,
    sourceUrls: startup.sourceUrls,
    companyEmail: startup.companyEmail ? maskEmail(startup.companyEmail) : null,
    companyEmailSource: startup.companyEmailSource,
    flags: engineFlags(startup.engineNote),
    enrichedAt: startup.enrichedAt?.toISOString() ?? null,
    domainCheck: check
      ? { provider: check.provider, mxHosts: check.mxHosts, checkedAt: check.checkedAt.toISOString(), pattern: check.pattern, patternExamples: check.patternExamples, isCatchAll: check.isCatchAll }
      : null,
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
