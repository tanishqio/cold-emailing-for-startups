import { SECTOR_OPTIONS, type ProfileInput } from "@/lib/profile/schema";

// The saved profile (GET /api/profile) as an editable form, for users coming back to /background.

type SavedProfile = Omit<ProfileInput, "education" | "experience" | "stagePref"> & {
  stagePref: string | null;
  education: ProfileInput["education"];
  experience: ProfileInput["experience"];
};

// Sector values from the first version of the form.
const OLD_SECTORS: Record<string, string> = { healthtech: "health", consumer: "d2c" };
const SECTOR_VALUES = SECTOR_OPTIONS.map((o) => o.value) as string[];

export function profileToInput(p: SavedProfile): ProfileInput {
  return {
    fullName: p.fullName,
    headline: p.headline,
    location: p.location,
    linkedinUrl: p.linkedinUrl,
    githubUrl: p.githubUrl,
    portfolioUrl: p.portfolioUrl,
    skills: p.skills,
    education: p.education.map((e) => ({
      institution: e.institution,
      degree: e.degree,
      field: e.field,
      startYear: e.startYear,
      endYear: e.endYear,
    })),
    experience: p.experience.map((e) => ({
      company: e.company,
      title: e.title,
      startDate: e.startDate,
      endDate: e.endDate,
      summary: e.summary,
    })),
    targetRole: p.targetRole,
    sectors: [...new Set(p.sectors.map((s) => OLD_SECTORS[s] ?? s).filter((s) => SECTOR_VALUES.includes(s)))],
    stagePref: p.stagePref,
    locationPref: p.locationPref,
    hometown: p.hometown,
    school: p.school,
    interests: p.interests,
    whyOutreach: p.whyOutreach,
  };
}
