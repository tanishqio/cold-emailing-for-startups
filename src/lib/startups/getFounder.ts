import { db } from "@/lib/db";
import { PRIMARY_EMAIL_QUERY, primaryEmailOf } from "@/lib/startups/maskEmail";

export async function getFounder(id: string) {
  const founder = await db.founder.findUnique({
    where: { id },
    include: {
      startup: { select: { id: true, name: true, domain: true, website: true, sector: true, city: true, stage: true, description: true } },
      education: { orderBy: { id: "asc" } },
      experience: { orderBy: { id: "asc" } },
      emails: PRIMARY_EMAIL_QUERY,
    },
  });
  if (!founder) return null;

  const { emails, ...rest } = founder;
  return { ...rest, primaryEmail: primaryEmailOf(emails) };
}

export type FounderDetail = NonNullable<Awaited<ReturnType<typeof getFounder>>>;
