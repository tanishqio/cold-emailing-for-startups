// Splits CV text into sections by their headings ("Education", "PROFESSIONAL EXPERIENCE",
// "Achievements & Leadership"...). Code only, no model: a heading is a short line that is
// nothing but one of the known titles.

export type SectionKind =
  | "summary"
  | "education"
  | "experience"
  | "projects"
  | "skills"
  | "achievements"
  | "leadership"
  | "other";

export type Section = { kind: SectionKind; title: string; lines: string[] };

const HEADINGS: [SectionKind, RegExp][] = [
  ["summary", /^(professional |career )?(summary|profile|objective|about( me)?)$/],
  ["education", /^(education( and training| details)?|academic (background|qualifications?|details)|academics|qualifications?)$/],
  [
    "experience",
    /^((professional|work|relevant|industry|internship) )?(experience|experiences|employment( history)?|work history|internships?)$/,
  ],
  ["projects", /^((personal|academic|key|selected|technical|major) )?projects?$/],
  [
    "skills",
    /^((technical|key|core|professional) )?(skills|skill set|skillset|competencies)( and (tools|technologies|expertise))?$|^(technologies|tech stack|tools( and technologies)?)$/,
  ],
  [
    "achievements",
    /^(achievements?|awards?|honou?rs?|accomplishments?)( and (awards?|honou?rs?|leadership|certifications?|activities|extracurriculars?))?$/,
  ],
  [
    "leadership",
    /^(leadership( experience| roles)?( and (activities|extracurriculars?|involvement))?|positions? of responsibility|extra ?curricular( activities)?|volunteer(ing)?( experience)?|activities)$/,
  ],
  [
    "other",
    /^(certifications?( and courses)?|courses|relevant coursework|coursework|interests|hobbies( and interests)?|languages|publications?|references|declaration|personal (details|information))$/,
  ],
];

function headingKind(line: string): SectionKind | null {
  const clean = line
    .trim()
    .replace(/[:\-–—]+$/, "")
    .replace(/&/g, "and")
    .replace(/\s+/g, " ")
    .toLowerCase();
  if (!clean || clean.length > 45) return null;
  for (const [kind, pattern] of HEADINGS) if (pattern.test(clean)) return kind;
  return looseHeadingKind(line.trim(), clean);
}

// Headings with other wording ("EXPERIENCE & INTERNSHIPS", "Research Work & Certifications",
// "Work Experience / Internships"). Only short lines that look like a heading (all capitals,
// or every word capitalised, no digits, no bullet) are matched by keyword, so a bullet or a
// job title ("Research Intern at DRDO") is never mistaken for one.
const LOOSE: [SectionKind, RegExp][] = [
  ["experience", /\b(experiences?|internships?|employment|work history|industrial training)\b/],
  ["projects", /\bprojects?\b/],
  ["achievements", /\b(achievements?|awards?|honou?rs?|accomplishments?|certifications?|certificates?|research|publications?|papers?|patents?)\b/],
  ["leadership", /\b(leadership|responsibilit(y|ies)|extra ?curricular|volunteer\w*|clubs?|societies)\b/],
  ["skills", /\b(skills?|technologies|tools|tech stack)\b/],
  ["education", /\b(education|academics?|qualifications?)\b/],
];

function looksLikeHeading(line: string): boolean {
  const text = line.replace(/[:\s]+$/, "");
  if (/\d|^[•\-*–]/.test(text) || text.split(/\s+/).length > 6) return false;
  const letters = text.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 3 && letters === letters.toUpperCase()) return true;
  return text.split(/\s+/).every((w) => /^([A-Z][a-z]*|and|&|of|\/|-|\+)$/.test(w));
}

function looseHeadingKind(line: string, clean: string): SectionKind | null {
  if (!looksLikeHeading(line)) return null;
  for (const [kind, pattern] of LOOSE) if (pattern.test(clean)) return kind;
  return null;
}

// header: everything before the first heading (name, headline, contact line).
export function splitSections(text: string): { header: string[]; sections: Section[] } {
  const header: string[] = [];
  const sections: Section[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const kind = headingKind(line);
    if (kind) {
      sections.push({ kind, title: line.replace(/[:]+$/, ""), lines: [] });
    } else if (sections.length === 0) {
      header.push(line);
    } else {
      sections[sections.length - 1].lines.push(line);
    }
  }
  return { header, sections };
}

export function linesOf(sections: Section[], kind: SectionKind): string[] {
  return sections.filter((s) => s.kind === kind).flatMap((s) => s.lines);
}
