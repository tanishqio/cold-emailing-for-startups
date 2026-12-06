import type { LlmFacts, RegexFacts } from "@/lib/cv/schema";
import type { ProfileInput } from "@/lib/profile/schema";

// Builds the editable draft shown on the confirm screen from the extraction result.
// Contact links always come from regex and PDF annotations, never from the LLM.
export function draftProfile(regexFacts: RegexFacts, llmFacts: LlmFacts | null): ProfileInput {
  return {
    fullName: llmFacts?.name ?? null,
    headline: llmFacts?.headline ?? null,
    location: llmFacts?.location ?? null,
    linkedinUrl: regexFacts.linkedinUrl,
    githubUrl: regexFacts.githubUrl,
    portfolioUrl: regexFacts.portfolioUrl,
    skills: llmFacts?.skills ?? [],
    education: (llmFacts?.education ?? []).map((e) => ({
      institution: e.institution,
      degree: e.degree,
      field: e.field,
      startYear: e.startYear,
      endYear: e.endYear,
    })),
    experience: (llmFacts?.experience ?? []).map((e) => ({
      company: e.company,
      title: e.title,
      startDate: e.startDate,
      endDate: e.endDate,
      summary: e.summary,
    })),
    targetRole: null,
    sectors: [],
    stagePref: null,
    locationPref: null,
    hometown: null,
    school: null,
    interests: llmFacts?.interests ?? [],
    whyOutreach: null,
  };
}
