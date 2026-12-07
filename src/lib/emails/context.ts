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
    // For the cold email format: the main degree, its last year, every CV bullet and achievement,
    // the profile links, and the raw CV text (every number in an email must be in it).
    college: string | null;
    gradYear: number | null;
    degree: string | null; // "B.Tech"
    field: string | null; // "CSE"
    experience: { company: string; title: string | null; bullets: string[] }[];
    achievements: { kind: string; text: string; summary: string }[];
    links: { linkedin: string | null; github: string | null; portfolio: string | null };
    cvText: string;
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
      ...mainDegree(profile.education),
      experience: profile.experience.map((e) => ({ company: e.company, title: e.title, bullets: e.bullets })),
      achievements: profile.achievements.map((a) => ({ kind: a.kind, text: a.text, summary: a.summary })),
      links: { linkedin: profile.linkedinUrl, github: profile.githubUrl, portfolio: profile.portfolioUrl },
      cvText: profile.cvText ?? "",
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
    ctx.user.degree,
    ctx.user.field,
    ctx.user.gradYear ? String(ctx.user.gradYear) : null,
    ...ctx.user.experience.flatMap((e) => [e.title, ...e.bullets]),
    ...ctx.user.achievements.flatMap((a) => [a.text, a.summary]),
    ctx.user.links.linkedin,
    ctx.user.links.github,
    ctx.user.links.portfolio,
    ctx.user.cvText,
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

// The degree the email talks about: the first one that is not school (Class XII, CBSE...).
const SCHOOL = /\b(class|school|cbse|icse|hsc|ssc|xii|x)\b/i;
const FIELD_SHORT: [RegExp, string][] = [
  [/computer science/i, "CSE"],
  [/information technology/i, "IT"],
  [/electronics/i, "ECE"],
  [/electrical/i, "EE"],
  [/mechanical/i, "ME"],
  [/civil/i, "Civil"],
  [/chemical/i, "Chemical"],
  [/data science/i, "Data Science"],
];

function mainDegree(education: { institution: string; degree: string | null; field: string | null; endYear: number | null }[]) {
  const e = education.find((x) => !SCHOOL.test(`${x.degree ?? ""} ${x.institution}`)) ?? null;
  if (!e) return { college: null, gradYear: null, degree: null, field: null };
  const degree = e.degree?.split(",")[0].trim() || null;
  const fieldText = e.field ?? e.degree?.split(",").slice(1).join(",") ?? "";
  const field = FIELD_SHORT.find(([re]) => re.test(fieldText))?.[1] ?? (fieldText.trim() || null);
  return { college: e.institution, gradYear: e.endYear, degree, field };
}