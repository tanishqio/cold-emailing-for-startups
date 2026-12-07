import { extractAchievements, type AchievementEntry } from "@/lib/cv/extract/achievements";
import { extractEducation, type EducationEntry } from "@/lib/cv/extract/education";
import { extractExperience, splitRoles, type ExperienceEntry } from "@/lib/cv/extract/experience";
import { parseHeader } from "@/lib/cv/extract/header";
import { toItems } from "@/lib/cv/extract/lines";
import { linesOf, splitSections, type SectionKind } from "@/lib/cv/extract/sections";
import { extractSkills } from "@/lib/cv/extract/skills";
import { extractRegexFacts } from "@/lib/cv/regexFacts";

// The CV pipeline, one step at a time. Code first (sections, bullets, years, grades, skills);
// small model calls only for the parts code cannot read (role names, one-line summaries).
// onEvent is called as each step really finishes, for the processing page.

export type ParsedCv = {
  fullName: string | null;
  headline: string | null;
  location: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  emails: string[];
  phones: string[];
  education: EducationEntry[];
  experience: ExperienceEntry[];
  skills: string[];
  achievements: AchievementEntry[];
  sections: SectionKind[];
};

export type ExtractEvent =
  | { step: "reading_pdf"; pages: number; chars: number }
  | { step: "found_sections"; sections: string[] }
  | { step: "education"; count: number; entries: { institution: string; degree: string | null; years: string | null }[] }
  | { step: "cgpa"; value: string | null }
  | { step: "experience"; count: number; companies: string[] }
  | { step: "role"; index: number; total: number; company: string }
  | { step: "bullets"; count: number }
  | { step: "skills"; count: number; sample: string[] }
  | { step: "achievements"; count: number; leadership: number }
  | { step: "saving" }
  | { step: "done"; profileId: string; durationMs: number }
  | { step: "error"; failedStep: string; message: string };

export type Emit = (event: ExtractEvent) => void;

const SECTION_LABELS: Record<SectionKind, string> = {
  summary: "Summary",
  education: "Education",
  experience: "Experience",
  projects: "Projects",
  skills: "Skills",
  achievements: "Achievements",
  leadership: "Leadership",
  other: "Other",
};

function yearsText(e: EducationEntry): string | null {
  if (!e.startYear && !e.endYear) return null;
  return `${e.startYear ?? "?"}-${e.endYear ?? "present"}`;
}

// Project stack lines like "DocuMind | Python, FastAPI, FAISS" or "Python, PyTorch, OpenCV | GitHub".
function techLines(projectLines: string[]): string[] {
  return toItems(projectLines)
    .filter((item) => item.type === "line")
    .flatMap((item) => item.text.split(/\s*\|\s*/))
    .filter((part) => (part.match(/,/g) ?? []).length >= 2);
}

// text: the CV text from unpdf. annotationLinks: URLs behind clickable words ("LinkedIn").
export async function extractCv(text: string, annotationLinks: string[], emit: Emit = () => {}): Promise<ParsedCv> {
  const { header, sections } = splitSections(text);
  const kinds = [...new Set(sections.map((s) => s.kind).filter((k) => k !== "other"))];
  emit({ step: "found_sections", sections: kinds.map((k) => SECTION_LABELS[k]) });

  const { entries: education } = await extractEducation(linesOf(sections, "education"));
  emit({
    step: "education",
    count: education.length,
    entries: education.map((e) => ({ institution: e.institution, degree: [e.degree, e.field].filter(Boolean).join(", ") || null, years: yearsText(e) })),
  });
  emit({ step: "cgpa", value: education.find((e) => e.grade)?.grade ?? null });

  const experienceLines = linesOf(sections, "experience");
  const roles = splitRoles(experienceLines);
  emit({ step: "experience", count: roles.length, companies: roles.map((r) => r.header[0] ?? "") });
  const experience: ExperienceEntry[] = [];
  for (const [index, role] of roles.entries()) {
    const [entry] = await extractExperience([...role.header, ...role.bullets.map((b) => `\u2022 ${b}`)]);
    if (entry) experience.push(entry);
    emit({ step: "role", index: index + 1, total: roles.length, company: entry?.company ?? "" });
  }
  emit({ step: "bullets", count: experience.reduce((n, e) => n + e.bullets.length, 0) });

  const projectLines = linesOf(sections, "projects");
  const mentionText = [...experience.flatMap((e) => e.bullets), ...projectLines].join("\n");
  const skills = extractSkills(linesOf(sections, "skills"), techLines(projectLines), mentionText, text);
  emit({ step: "skills", count: skills.length, sample: skills.slice(0, 6) });

  const achievements = await extractAchievements([
    { kind: "achievements", lines: linesOf(sections, "achievements") },
    { kind: "leadership", lines: linesOf(sections, "leadership") },
  ]);
  emit({ step: "achievements", count: achievements.length, leadership: achievements.filter((a) => a.kind === "leadership").length });

  const regex = extractRegexFacts(text, annotationLinks);
  const head = parseHeader(header);
  return {
    ...head,
    linkedinUrl: regex.linkedinUrl,
    githubUrl: regex.githubUrl,
    portfolioUrl: regex.portfolioUrl,
    emails: regex.emails,
    phones: regex.phones,
    education,
    experience,
    skills,
    achievements,
    sections: kinds,
  };
}
