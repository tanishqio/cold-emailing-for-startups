import { db } from "@/lib/db";
import { maskEmail, PRIMARY_EMAIL_QUERY, primaryEmailOf } from "@/lib/startups/maskEmail";

export async function getFounder(id: string) {
  const founder = await db.founder.findUnique({
    where: { id },
    include: {
      startup: { select: { id: true, name: true, domain: true, website: true, sector: true, city: true, stage: true, description: true, companyEmail: true } },
      education: { orderBy: { id: "asc" } },
      experience: { orderBy: { id: "asc" } },
      emails: PRIMARY_EMAIL_QUERY,
    },
  });
  if (!founder) return null;

  const { emails, startup, ...rest } = founder;
  // The company inbox is the fallback when the founder has no email of their own.
  return {
    ...rest,
    startup: { ...startup, companyEmail: startup.companyEmail ? maskEmail(startup.companyEmail) : null },
    primaryEmail: primaryEmailOf(emails),
  };
}

export type FounderDetail = NonNullable<Awaited<ReturnType<typeof getFounder>>>;
