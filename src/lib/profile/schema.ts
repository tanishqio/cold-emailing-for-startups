import { z } from "zod";

// The profile the user confirms on the onboarding screen (CV facts + intake answers).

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
  { value: "seed", label: "Early / seed" },
  { value: "series_a_b", label: "Series A to B" },
  { value: "growth", label: "Growth" },
  { value: "any", label: "Any" },
] as const;

const sectorValues = SECTOR_OPTIONS.map((o) => o.value) as [string, ...string[]];
const stageValues = STAGE_OPTIONS.map((o) => o.value) as [string, ...string[]];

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
});

export const confirmedExperienceSchema = z.object({
  company: z.string().trim().min(1, "Company is required").max(200),
  title: optionalText,
  startDate: optionalText,
  endDate: optionalText,
  summary: optionalText,
});

export const confirmedProfileSchema = z.object({
  fullName: optionalText,
  headline: optionalText,
  location: optionalText,
  linkedinUrl: optionalUrl,
  githubUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  skills: stringList,
  education: z.array(confirmedEducationSchema).max(20),
  experience: z.array(confirmedExperienceSchema).max(30),
  // Intake answers
  targetRole: optionalText,
  sectors: z.array(z.enum(sectorValues)).max(sectorValues.length),
  stagePref: z.enum(stageValues).nullable(),
  locationPref: optionalText,
  hometown: optionalText,
  school: optionalText,
  interests: stringList,
  whyOutreach: optionalText,
});

// What the form sends (before trimming and transforms) and what the server stores.
export type ProfileInput = z.input<typeof confirmedProfileSchema>;
export type ConfirmedProfile = z.output<typeof confirmedProfileSchema>;
