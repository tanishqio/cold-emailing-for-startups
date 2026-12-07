import { tidy } from "@/lib/cv/extract/text";

// Grades as written in a CV: "CGPA: 8.9/10", "CGPA 8.17", "8.7 CGPA", "GPA: 3.8/4.0",
// "Aggregate: 70%", "87.4%". Returns the text exactly as written plus the number and its scale.
const GRADE_PATTERNS = [
  /\b(?:c?gpa|cpi|sgpa)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?)(?:\s*\/\s*(\d{1,3}(?:\.\d)?))?/i,
  /\b(\d{1,2}(?:\.\d{1,2})?)(?:\s*\/\s*(\d{1,3}(?:\.\d)?))?\s*(?:c?gpa|cpi)\b/i,
  /\b(?:aggregate|percentage|marks|score)\s*[:\-]?\s*(\d{2,3}(?:\.\d{1,2})?)\s*%/i,
  /\b(\d{2,3}(?:\.\d{1,2})?)\s*%/,
  // A bare "8.7/10" typed on the profile page
  /\b(\d{1,2}(?:\.\d{1,2})?)\s*\/\s*(10|4|4\.0|5)\b/,
];

export type Grade = { grade: string | null; gradeValue: number | null; gradeScale: number | null };

export function findGrade(text: string): Grade {
  for (const [index, pattern] of GRADE_PATTERNS.entries()) {
    const match = pattern.exec(text);
    if (!match) continue;
    const value = Number(match[1]);
    const percent = index === 2 || index === 3;
    const scale = percent ? 100 : match[2] ? Number(match[2]) : value <= 4 ? 4 : 10;
    if (!Number.isFinite(value) || value > scale) continue;
    return { grade: tidy(match[0]), gradeValue: value, gradeScale: scale };
  }
  return { grade: null, gradeValue: null, gradeScale: null };
}
