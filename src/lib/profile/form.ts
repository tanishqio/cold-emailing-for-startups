import type { EmploymentType } from "@/lib/profile/schema";

// The profile as the /profile page edits it (what GET /api/profile returns, minus ids and keys).

export type EducationForm = {
  institution: string;
  degree: string | null;
  field: string | null;
  startYear: number | null;
  endYear: number | null;
  grade: string | null;
};

export type ExperienceForm = {
  company: string;
  title: string | null;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  employmentType: EmploymentType | null;
  summary: string | null;
  bullets: string[];
  bulletSummaries: string[];
};

export type AchievementForm = { kind: "achievement" | "leadership"; text: string; summary: string };

export type ProfileForm = {
  fullName: string | null;
  headline: string | null;
  location: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  email: string | null;
  phone: string | null;
  skills: string[];
  education: EducationForm[];
  experience: ExperienceForm[];
  achievements: AchievementForm[];
  targetRole: string | null;
  sectors: string[];
  stagePref: "seed" | "series_a_b" | "growth" | "any" | null;
  locationPref: string | null;
  // Kept as they are; not shown on the page.
  hometown: string | null;
  school: string | null;
  interests: string[];
  whyOutreach: string | null;
};

export type ProfileResponse = ProfileForm & { verifiedAt: string | null };

export function emptyProfile(): ProfileForm {
  return {
    fullName: null,
    headline: null,
    location: null,
    linkedinUrl: null,
    githubUrl: null,
    portfolioUrl: null,
    email: null,
    phone: null,
    skills: [],
    education: [],
    experience: [],
    achievements: [],
    targetRole: null,
    sectors: [],
    stagePref: null,
    locationPref: null,
    hometown: null,
    school: null,
    interests: [],
    whyOutreach: null,
  };
}

// GET /api/profile -> form (drops ids, keys and the computed grade numbers).
export function toForm(p: Record<string, unknown> & ProfileResponse): ProfileForm {
  return {
    ...emptyProfile(),
    fullName: p.fullName,
    headline: p.headline,
    location: p.location,
    linkedinUrl: p.linkedinUrl,
    githubUrl: p.githubUrl,
    portfolioUrl: p.portfolioUrl,
    email: p.email ?? null,
    phone: p.phone ?? null,
    skills: p.skills ?? [],
    education: (p.education ?? []).map((e) => ({
      institution: e.institution,
      degree: e.degree,
      field: e.field,
      startYear: e.startYear,
      endYear: e.endYear,
      grade: e.grade ?? null,
    })),
    experience: (p.experience ?? []).map((e) => ({
      company: e.company,
      title: e.title,
      location: e.location ?? null,
      startDate: e.startDate,
      endDate: e.endDate,
      employmentType: e.employmentType ?? null,
      summary: e.summary,
      bullets: e.bullets ?? [],
      bulletSummaries: e.bulletSummaries ?? [],
    })),
    achievements: (p.achievements ?? []).map((a) => ({ kind: a.kind, text: a.text, summary: a.summary })),
    targetRole: p.targetRole,
    sectors: p.sectors ?? [],
    stagePref: p.stagePref,
    locationPref: p.locationPref,
    hometown: p.hometown,
    school: p.school,
    interests: p.interests ?? [],
    whyOutreach: p.whyOutreach,
  };
}

export function yearSpan(start: number | null, end: number | null): string | null {
  if (!start && !end) return null;
  if (start && !end) return `${start}–Present`;
  return start ? `${start}–${end}` : String(end);
}

export function dateSpan(start: string | null, end: string | null): string | null {
  if (!start && !end) return null;
  return start ? `${start} – ${end ?? "Present"}` : end;
}
