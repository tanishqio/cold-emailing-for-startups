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
