import { z } from "zod";

// The profile the user checks on /profile: CV facts plus the quick-question answers.

export const SECTOR_OPTIONS = [
  { value: "ai", label: "AI" },
  { value: "fintech", label: "Fintech" },
  { value: "saas", label: "SaaS" },
  { value: "health", label: "Health" },
  { value: "edtech", label: "Edtech" },
  { value: "d2c", label: "D2C" },
  { value: "climate", label: "Climate" },
  { value: "deeptech", label: "Deeptech" },
  { value: "other", label: "Other" },
] as const;

export type SectorKey = (typeof SECTOR_OPTIONS)[number]["value"];

// Stored in UserProfile.targetRole. Older free-text answers ("SDE intern") are read by roleFromText in matching.
export const TARGET_ROLE_OPTIONS = [
  { value: "sde", label: "SDE" },
  { value: "ai_ml", label: "AI / ML" },
  { value: "product", label: "Product" },
  { value: "data", label: "Data" },
  { value: "other", label: "Other" },
] as const;

export const STAGE_OPTIONS = [
  { value: "seed", label: "Early (seed)" },
  { value: "series_a_b", label: "Growth (Series A to B)" },
  { value: "any", label: "Any" },
] as const;

export const EMPLOYMENT_TYPES = ["internship", "full-time", "part-time", "freelance"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

const sectorValues = SECTOR_OPTIONS.map((o) => o.value) as [string, ...string[]];
// Older profiles may still say "growth"; it stays valid.
const stageValues = ["seed", "series_a_b", "growth", "any"] as const;

// Trimmed text; an empty string becomes null.
const optionalText = z
  .string()
  .trim()
  .max(1000)
  .nullable()
  .transform((value) => value || null);

const optionalUrl = optionalText.pipe(
  z.url({ protocol: /^https?$/, error: "Enter a full URL starting with https://" }).nullable(),
);

const year = z.number().int().min(1950).max(2100).nullable();

// Drops blank entries the user left in a list.
const stringList = z
  .array(z.string().trim().max(200))
  .max(100)
  .transform((items) => items.filter(Boolean));

export const confirmedEducationSchema = z.object({
  institution: z.string().trim().min(1, "Institution is required").max(200),
  degree: optionalText,
  field: optionalText,
  startYear: year,
  endYear: year,
  // As written, e.g. "CGPA: 8.7/10". The number and scale are worked out when saving.
  grade: optionalText.default(null),
});

export const confirmedExperienceSchema = z.object({
  company: z.string().trim().min(1, "Company is required").max(200),
  title: optionalText,
  location: optionalText.default(null),
  startDate: optionalText,
  endDate: optionalText,
  employmentType: z.enum(EMPLOYMENT_TYPES).nullable().default(null),
  summary: optionalText,
  bullets: z.array(z.string().trim().max(1500)).max(40).default([]),
  bulletSummaries: z.array(z.string().trim().max(300)).max(40).default([]),
});

export const confirmedAchievementSchema = z.object({
  kind: z.enum(["achievement", "leadership"]),
  text: z.string().trim().min(1, "The original line is required").max(1500),
  summary: z.string().trim().min(1, "A one-line summary is required").max(300),
});

export const confirmedProfileSchema = z.object({
  fullName: optionalText,
  headline: optionalText,
  location: optionalText,
  linkedinUrl: optionalUrl,
  githubUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  email: optionalText.pipe(z.email({ error: "Enter a valid email address" }).nullable()).default(null),
  phone: optionalText.default(null),
  skills: stringList,
  education: z.array(confirmedEducationSchema).max(20),
  experience: z.array(confirmedExperienceSchema).max(30),
  achievements: z.array(confirmedAchievementSchema).max(40).default([]),
  // Quick-question answers
  targetRole: optionalText,
  sectors: z.array(z.enum(sectorValues)).max(sectorValues.length),
  stagePref: z.enum(stageValues).nullable(),
  locationPref: optionalText,
  // Kept from Part 1; no longer asked on the profile page.
  hometown: optionalText.default(null),
  school: optionalText.default(null),
  interests: stringList.default([]),
  whyOutreach: optionalText.default(null),
});

// What the form sends (before trimming and transforms) and what the server stores.
export type ProfileInput = z.input<typeof confirmedProfileSchema>;
export type ConfirmedProfile = z.output<typeof confirmedProfileSchema>;
