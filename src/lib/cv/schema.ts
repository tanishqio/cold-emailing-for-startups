import { z } from "zod";

// What the LLM must return for a CV. The same schema is sent to Ollama as the
// JSON output format and used to validate the reply.

const text = z.string().nullable();
const year = z.number().int().nullable();

export const educationFactSchema = z.object({
  institution: z.string(),
  degree: text,
  field: text,
  startYear: year,
  endYear: year,
  grade: text,
});

export const experienceFactSchema = z.object({
  company: z.string(),
  title: text,
  startDate: text,
  endDate: text,
  location: text,
  summary: text.describe("One line"),
});

export const projectFactSchema = z.object({
  name: z.string(),
  oneLine: text,
  tech: z.array(z.string()),
});

export const llmFactsSchema = z.object({
  name: text,
  headline: text,
  location: text,
  education: z.array(educationFactSchema),
  experience: z.array(experienceFactSchema),
  projects: z.array(projectFactSchema),
  skills: z.array(z.string()),
  interests: z.array(z.string()),
  achievements: z.array(z.string()),
});

export type LlmFacts = z.infer<typeof llmFactsSchema>;

export const llmFactsJsonSchema = z.toJSONSchema(llmFactsSchema);

// Facts found deterministically (regex and PDF link annotations), never by the LLM.
export type UrlType = "linkedin" | "github" | "portfolio" | "other";

export type RegexFacts = {
  emails: string[];
  phones: string[];
  urls: { url: string; type: UrlType }[];
  // The single best guess per profile link, used to prefill the confirm screen.
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
};

export type LlmStatus = "ok" | "failed";

export type CvExtraction = {
  cvUploadId: string;
  regexFacts: RegexFacts;
  llmFacts: LlmFacts | null;
  llmStatus: LlmStatus;
};
