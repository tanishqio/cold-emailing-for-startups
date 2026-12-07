import { db } from "@/lib/db";
import { matchSkills } from "@/lib/matching/fit";
import { scoreFounder } from "@/lib/matching/score";
import type { SharedFact, StoredBreakdown } from "@/lib/matching/types";
import { buildUserFacts } from "@/lib/matching/userFacts";
import { getProfile } from "@/lib/profile/getProfile";

// Everything an email may be built from: the user's profile, the founder, the startup and the
// shared facts from matching. The grounding check only allows what is in here.

export type EmailContext = {
  user: {
    name: string;
    headline: string | null;
    colleges: string[];
    companies: string[];
    skills: string[];
    interests: string[];
    whyOutreach: string | null;
  };
  founder: { id: string; name: string; firstName: string; role: string; bio: string | null; education: string[]; experience: string[] };
  startup: { name: string; sector: string | null; city: string | null; description: string | null };
  sharedFacts: SharedFact[];
};

export class EmailContextError extends Error {}

export async function loadEmailContext(userId: string, founderId: string): Promise<EmailContext> {
  const [profile, founder, match] = await Promise.all([
    getProfile(userId),
    db.founder.findUnique({
      where: { id: founderId },
      include: {
        startup: { select: { id: true, name: true, sector: true, city: true, description: true } },
        education: { select: { institution: true, startYear: true, endYear: true } },
        experience: { select: { company: true } },
        emails: { where: { isPrimary: true }, select: { confidence: true }, take: 1 },
      },
    }),
    db.match.findUnique({ where: { userId_founderId: { userId, founderId } } }),
  ]);
  if (!profile) throw new EmailContextError("Add your background first.");
  if (!founder) throw new EmailContextError("This founder does not exist.");

  // Use the facts the People page showed. Without a match row (not ranked yet), work them out now.
  let sharedFacts: SharedFact[];
  if (match) {
    sharedFacts = (match.breakdown as unknown as StoredBreakdown).sharedFacts ?? [];
  } else {
    const user = buildUserFacts(profile);
    const text = [founder.startup.name, founder.startup.sector, founder.startup.description, founder.bio].filter(Boolean).join(". ");
    sharedFacts = scoreFounder(user, {
      id: founder.id,
      name: founder.name,
      role: founder.role,
      sourceUrl: founder.sourceUrls[0] ?? null,
      education: founder.education,
      experience: founder.experience,
      startup: founder.startup,
      emailConfidence: founder.emails[0]?.confidence ?? null,
      likely: founder.confidence === "likely",
      fit: { points: 0, mode: "keywords", matchedSkills: matchSkills(user, text) },
    }).sharedFacts;
  }

  return {
    user: {
      name: profile.fullName || "a student",
      headline: profile.headline,
      colleges: profile.education.map((e) => e.institution),
      companies: profile.experience.map((e) => e.company),
      skills: profile.skills,
      interests: profile.interests,
      whyOutreach: profile.whyOutreach,
    },
    founder: {
      id: founder.id,
      name: founder.name,
      firstName: founder.firstName || founder.name.split(" ")[0],
      role: founder.role,
      bio: founder.bio,
      education: founder.education.map((e) => e.institution),
      experience: founder.experience.map((e) => e.company),
    },
    startup: {
      name: founder.startup.name,
      sector: founder.startup.sector,
      city: founder.startup.city,
      description: founder.startup.description,
    },
    sharedFacts,
  };
}

// All the input text in one string, for the grounding check.
export function contextText(ctx: EmailContext, extra: string[] = []): string {
  return [
    ctx.user.name,
    ctx.user.headline,
    ...ctx.user.colleges,
    ...ctx.user.companies,
    ...ctx.user.skills,
    ...ctx.user.interests,
    ctx.user.whyOutreach,
    ctx.founder.name,
    ctx.founder.role,
    ctx.founder.bio,
    ...ctx.founder.education,
    ...ctx.founder.experience,
    ctx.startup.name,
    ctx.startup.sector,
    ctx.startup.city,
    ctx.startup.description,
    ...ctx.sharedFacts.flatMap((f) => [f.label, f.detail]),
    ...extra,
  ]
    .filter(Boolean)
    .join("\n");
}
