import { z } from "zod";
import { llmJson } from "@/lib/cv/extract/llm";
import { findDateRange } from "@/lib/cv/extract/lines";
import { appearsIn, tidy } from "@/lib/cv/extract/text";

// Education: code splits the section into entries and reads years and the grade (CGPA, GPA, %).
// The model is only asked for institution / degree / field when code cannot find them, and
// every value it gives must be written in that entry.

export type EducationEntry = {
  institution: string;
  degree: string | null;
  field: string | null;
  startYear: number | null;
  endYear: number | null;
  grade: string | null; // exactly as written, e.g. "CGPA: 9.49/10"
  gradeValue: number | null;
  gradeScale: number | null;
};

const INSTITUTION = /\b(university|institute|college|school|academy|vidyalaya|vidyapeeth|polytechnic|iit|iiit|nit|iim|bits|campus)\b/i;
const DEGREE =
  /\b(b\.?\s?tech|m\.?\s?tech|b\.e\b\.?|m\.e\b\.?|b\.?sc|m\.?sc|bca|mca|bba|mba|ph\.?d|bachelor'?s?|master'?s?|diploma|doctorate|class\s+(x|xii|10|12)(th)?|10th|12th|ssc|hsc|cbse|icse|senior secondary|higher secondary|secondary)\b/i;
const NOISE = /^(relevant )?coursework\b|^courses?\b|^thesis\b|^activities\b/i;

// CGPA: 8.9/10, CGPA 8.17, 8.7 CGPA, GPA: 3.8/4.0, Aggregate: 70%, Percentage: 87.4%
const GRADE_PATTERNS = [
  /\b(?:c?gpa|cpi|sgpa)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?)(?:\s*\/\s*(\d{1,3}(?:\.\d)?))?/i,
  /\b(\d{1,2}(?:\.\d{1,2})?)(?:\s*\/\s*(\d{1,3}(?:\.\d)?))?\s*(?:c?gpa|cpi)\b/i,
  /\b(?:aggregate|percentage|marks|score)\s*[:\-]?\s*(\d{2,3}(?:\.\d{1,2})?)\s*%/i,
  /\b(\d{2,3}(?:\.\d{1,2})?)\s*%/,
];

export function findGrade(text: string): Pick<EducationEntry, "grade" | "gradeValue" | "gradeScale"> {
  for (const [index, pattern] of GRADE_PATTERNS.entries()) {
    const match = pattern.exec(text);
    if (!match) continue;
    const value = Number(match[1]);
    const percent = index >= 2;
    const scale = percent ? 100 : match[2] ? Number(match[2]) : value <= 4 ? 4 : 10;
    if (!Number.isFinite(value) || value > scale) continue;
    return { grade: tidy(match[0]), gradeValue: value, gradeScale: scale };
  }
  return { grade: null, gradeValue: null, gradeScale: null };
}

function years(text: string): { startYear: number | null; endYear: number | null } {
  const range = findDateRange(text);
  const year = (s: string | null) => (s && /(19|20)\d{2}/.test(s) ? Number(s.match(/(19|20)\d{2}/)![0]) : null);
  if (!range) return { startYear: null, endYear: null };
  return { startYear: year(range.start), endYear: year(range.end) };
}

// A new entry starts at a line with an institution (or degree) when the current entry already has one.
function splitEntries(lines: string[]): string[][] {
  const entries: string[][] = [];
  let current: string[] = [];
  let hasInstitution = false;
  let hasDegree = false;
  for (const line of lines) {
    if (NOISE.test(line)) continue;
    const inst = INSTITUTION.test(line);
    const deg = DEGREE.test(line);
    if (current.length > 0 && ((inst && hasInstitution) || (deg && hasDegree))) {
      entries.push(current);
      current = [];
      hasInstitution = false;
      hasDegree = false;
    }
    current.push(line);
    hasInstitution ||= inst;
    hasDegree ||= deg;
  }
  if (current.length) entries.push(current);
  return entries.filter((e) => e.some((l) => INSTITUTION.test(l) || DEGREE.test(l)));
}

function cleanSegment(segment: string, range: string | null, grade: string | null): string {
  let s = segment;
  if (range) s = s.replace(range, "");
  if (grade) s = s.replace(grade, "");
  return tidy(s.replace(/\b(present|current)\b/i, "").replace(/[|,\u2013\u2014\-:]+\s*$/, "").replace(/^\s*[|,\u2013\u2014\-:]+/, ""));
}

const STATES =
  "karnataka|maharashtra|tamil nadu|kerala|telangana|andhra pradesh|uttar pradesh|madhya pradesh|rajasthan|gujarat|punjab|haryana|west bengal|odisha|bihar|jharkhand|assam|uttarakhand|himachal pradesh|goa|chhattisgarh|jammu and kashmir";
const CITY = "new delhi|delhi|mumbai|bengaluru|bangalore|pune|hyderabad|chennai|kolkata|noida|gurugram|gurgaon|ahmedabad|jaipur|lucknow|chandigarh";

// Two-column CVs put the location after the name on the same line:
// "NIT Karnataka, Surathkal Karnataka, India", "GGSIPU New Delhi", "Delhi Public School, R.K. Puram New Delhi".
// A trailing "<city or state>, India" always goes. A trailing city goes when the name ends with an
// institution word or ")", or the city is already in the name ("IIT Delhi" keeps its "Delhi").
function stripPlace(name: string): string {
  let s = tidy(name).replace(new RegExp(`[,\\s]+(${CITY}|${STATES}),\\s*India$`, "i"), "");
  const trailing = new RegExp(`^(.*?)[,\\s]+(${CITY})$`, "i").exec(s);
  if (trailing) {
    const [, rest, city] = trailing;
    const endsLikeName = /(university|college|institute|school|campus|studies|\))$/i.test(rest);
    const cityInName = new RegExp(`\\b${city.split(" ").pop()}\\b`, "i").test(rest);
    if (endsLikeName || cityInName) s = rest;
  }
  return tidy(s.replace(/[,\s]+$/, ""));
}

// Code-only reading of one entry.
function codeEntry(lines: string[]): EducationEntry {
  const text = lines.join(" \n ");
  const range = findDateRange(text)?.text ?? null;
  const grade = findGrade(text);
  // Split on " | "; a piece that holds both the institution and the degree is split on commas too.
  const segments = lines
    .flatMap((l) => l.split(/\s+\|\s+|\s*\|\s*/))
    .flatMap((s) => (INSTITUTION.test(s) && DEGREE.test(s) ? s.split(/,\s+/) : [s]))
    .map((s) => cleanSegment(s, range, grade.grade))
    .filter((s) => /[a-z]/i.test(s));

  const institutionSeg = segments.find((s) => INSTITUTION.test(s)) ?? null;
  const degreeSeg = segments.find((s) => DEGREE.test(s) && s !== institutionSeg) ?? null;

  let degree: string | null = null;
  let field: string | null = null;
  if (degreeSeg) {
    // "Bachelor of Technology in Computer Science and Engineering", "B.Tech, Computer Science", "B.Tech – Electronics (VLSI)"
    const split = degreeSeg.match(/^(.*?)(?:\s+in\s+|,\s*|\s+[\u2013\-]\s+)(.+)$/i);
    degree = tidy(split ? split[1] : degreeSeg);
    field = split ? tidy(split[2]) : null;
  }
  // "Vivekananda Institute ... (GGSIPU) Delhi, India": drop a trailing "City, Country".
  // and ", affiliated to ..." after the name.
  const institution = institutionSeg ? stripPlace(institutionSeg.replace(/,?\s*(affiliated|under)\s+(to|with)\b.*$/i, "")) : "";

  return { institution, degree, field, ...years(text), ...grade };
}

const askSchema = z.object({
  institution: z.string(),
  degree: z.string().nullable(),
  field: z.string().nullable(),
});

const SYSTEM = `You read one education entry from a CV. Copy the institution name, the degree (e.g. "B.Tech", "Diploma", "Class XII") and the field of study exactly as written. Use null when something is not written. Reply with JSON only.`;

export async function extractEducation(lines: string[]): Promise<{ entries: EducationEntry[]; usedModel: boolean }> {
  let usedModel = false;
  const entries: EducationEntry[] = [];
  for (const entryLines of splitEntries(lines)) {
    const entry = codeEntry(entryLines);
    const text = entryLines.join("\n");
    if (!entry.institution || !entry.degree) {
      const answer = await llmJson(askSchema, SYSTEM, text, 20000);
      usedModel = true;
      if (answer) {
        if (!entry.institution && appearsIn(answer.institution, text)) entry.institution = tidy(answer.institution);
        if (!entry.degree && answer.degree && appearsIn(answer.degree, text)) entry.degree = tidy(answer.degree);
        if (!entry.field && answer.field && appearsIn(answer.field, text)) entry.field = tidy(answer.field);
      }
    }
    if (entry.institution || entry.degree) entries.push({ ...entry, institution: entry.institution || entry.degree || "" });
  }
  return { entries, usedModel };
}
