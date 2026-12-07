import { companyKey, institutionKey } from "@/lib/normalize";
import { cityKey, mentionsRemote } from "@/lib/matching/places";
import { roleFromText } from "@/lib/matching/roles";
import type { UserFacts } from "@/lib/matching/types";
import { SECTOR_OPTIONS, type SectorKey } from "@/lib/profile/schema";

type ProfileForMatching = {
  skills: string[];
  interests: string[];
  sectors: string[];
  targetRole: string | null;
  locationPref: string | null;
  location: string | null;
  school: string | null;
  education: { institution: string; startYear: number | null; endYear: number | null }[];
  experience: { company: string }[];
};

const SECTOR_KEYS = SECTOR_OPTIONS.map((o) => o.value) as string[];

// The user's fact set, with normalised keys, built once per matching run.
// Keys are recomputed from the names so new aliases in normalize.ts apply to old profiles too.
export function buildUserFacts(profile: ProfileForMatching): UserFacts {
  const colleges = profile.education.map((e) => ({
    name: e.institution,
    key: institutionKey(e.institution),
    startYear: e.startYear,
    endYear: e.endYear,
  }));
  // The intake question "Which school or college are you from?" counts too, without years.
  if (profile.school && !colleges.some((c) => c.key === institutionKey(profile.school!))) {
    colleges.push({ name: profile.school, key: institutionKey(profile.school), startYear: null, endYear: null });
  }

  return {
    colleges,
    companies: profile.experience.map((e) => ({ name: e.company, key: companyKey(e.company) })),
    skills: profile.skills,
    interests: profile.interests,
    sectors: profile.sectors.filter((s): s is SectorKey => SECTOR_KEYS.includes(s)),
    targetRole: roleFromText(profile.targetRole),
    city: cityKey(profile.locationPref) ?? cityKey(profile.location),
    remoteOk: mentionsRemote(profile.locationPref),
  };
}
