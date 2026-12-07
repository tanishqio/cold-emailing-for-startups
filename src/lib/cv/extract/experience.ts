import { z } from "zod";
import { ungroundedTerms } from "@/lib/grounding";
import { llmJson } from "@/lib/cv/extract/llm";
import { findDateRange, hasDate, shortLine, toBlocks, toItems, words, type Block } from "@/lib/cv/extract/lines";
import { appearsIn, tidy } from "@/lib/cv/extract/text";
import { cityKey } from "@/lib/matching/places";

// Experience: code splits the section into roles and keeps every bullet exactly as written.
// Then one small model call per role reads company / title / location and writes a one-line
// summary per bullet and a short summary of the role. Nothing the model writes is kept unless
// its names and numbers are in that role's own text.

export type EmploymentType = "internship" | "full-time" | "part-time" | "freelance";

export type ExperienceEntry = {
  company: string;
  title: string | null;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  employmentType: EmploymentType | null;
  summary: string | null;
  bullets: string[];
  bulletSummaries: string[];
};

const roleSchema = z.object({
  company: z.string(),
  title: z.string().nullable(),
  location: z.string().nullable(),
  summary: z.string(),
  bulletSummaries: z.array(z.string()),
});

const SYSTEM = `You read one job or internship from a CV.
- company: the organisation's name, copied exactly as written.
- title: the person's role, copied exactly as written.
- location: the city or "Remote" if written, else null.
- summary: one or two short sentences on what the person did in this role.
- bulletSummaries: one line per numbered bullet, in the same order, at most 12 words each.
Use only facts written in the text. Never add a number, name or tool that is not in that bullet. Reply with JSON only.`;

const ROLE_WORDS =
  /\b(intern|internship|engineer|developer|analyst|manager|lead|research(er)?|designer|associate|consultant|scientist|head|founder|co-founder|member|trainee|apprentice|assistant|fellow|architect|specialist|executive|officer|coordinator|volunteer)\b/i;

function employmentType(text: string): EmploymentType | null {
  if (/\bintern(ship)?\b|\btrainee\b|\bapprentice/i.test(text)) return "internship";
  if (/\bfreelanc|\bcontract(or)?\b/i.test(text)) return "freelance";
  if (/\bpart[- ]time\b/i.test(text)) return "part-time";
  if (/\bfull[- ]time\b/i.test(text)) return "full-time";
  return null;
}

// Plain-paragraph roles (no bullet characters). Two layouts:
// - the description follows the dates on the same line ("Razorpay, Intern, May 2024 - Jul 2024. Built ...");
// - the description is on its own lines under the header: each sentence-like line starts a bullet,
//   and a line that does not end its sentence continues on the next one.
function bulletsFromParagraph(block: Block): Block {
  if (block.bullets.length > 0) return block;

  const sentenceAt = block.header.findIndex((line, i) => i > 0 && words(line) >= 6 && !hasDate(line) && !line.includes(" | "));
  if (sentenceAt > 0) {
    const bullets: string[] = [];
    let open = false;
    for (const line of block.header.slice(sentenceAt)) {
      if (open && bullets.length) bullets[bullets.length - 1] += ` ${line}`;
      else bullets.push(line);
      open = !/[.!?]$/.test(line.trim());
    }
    return { header: block.header.slice(0, sentenceAt), bullets };
  }

  const text = block.header.join(" ");
  const range = findDateRange(text);
  if (!range) return block;
  const at = text.indexOf(range.text);
  const after = text.slice(at + range.text.length).replace(/^[.,;:\s|]+/, "");
  const sentences = after.split(/(?<=[.!?])\s+(?=[A-Z])/).map((s) => s.trim()).filter((s) => words(s) >= 3);
  return sentences.length ? { header: [text.slice(0, at + range.text.length)], bullets: sentences } : block;
}

// Code-only guess at company and title, used when the model is down or its answer is not grounded.
function codeCompanyTitle(header: string, dateText: string | null): { company: string; title: string | null } {
  const clean = dateText ? header.replace(dateText, " ") : header;
  const parts = clean
    .split(/\s+\|\s+|\s*\|\s*|,\s+|\s+[\u2013\u2014]\s+/)
    .map((p) => tidy(p.replace(/\[[^\]]*\]/g, "")))
    .filter((p) => /[a-z]/i.test(p));
  // "Defence Research and Development Organisation" has "Research" in it but is the company.
  const title = parts.find((p) => ROLE_WORDS.test(p) && !ORG.test(p)) ?? parts.find((p) => ROLE_WORDS.test(p)) ?? null;
  const company = parts.find((p) => p !== title && ORG.test(p)) ?? parts.find((p) => p !== title && !cityKey(p)) ?? title ?? "Unknown company";
  return { company, title };
}

// Words that mark an organisation's name, not a person's role.
const ORG = /\b(organi[sz]ation|institute|university|college|labs?|laborator(y|ies)|ltd|limited|pvt|private|inc|llp|technologies|solutions|corporation|corp|centre|center|foundation|ministry|department|bank|school|academy|council|agency|society)\b|\([A-Z][A-Z\s&-]{1,}\)/i;

// The model sometimes swaps company and title, or gives the city as the company
// ("Bhopal" from "Indian Institute of ... (IISER), Bhopal"). Fix those from the header.
function fixCompanyTitle(entry: ExperienceEntry, code: { company: string; title: string | null }) {
  const looksOrg = (s: string | null) => !!s && ORG.test(s);
  const looksRole = (s: string | null) => !!s && ROLE_WORDS.test(s) && !ORG.test(s);
  if (looksOrg(entry.title) && !looksOrg(entry.company)) {
    const oldCompany = entry.company;
    entry.company = entry.title!;
    entry.title = looksRole(oldCompany) ? oldCompany : code.title && !looksOrg(code.title) ? code.title : null;
    if (!entry.location && cityKey(oldCompany)) entry.location = oldCompany;
  }
  if (cityKey(entry.company) && words(entry.company) <= 2 && code.company !== entry.company) {
    if (!entry.location) entry.location = entry.company;
    entry.company = code.company;
  }
}

// Opening verbs a summary may use even when the bullet says it differently. "Led" and "Managed"
// are left out on purpose: they inflate what the person did.
const COMMON_VERBS = new Set(
  "built developed designed created implemented worked improved analyzed analysed optimized optimised migrated shipped trained evaluated integrated deployed tested wrote researched compared engineered automated reduced increased contributed collaborated conducted interviewed validated performed".split(" "),
);

// A model-written line is kept only if it is short, names nothing new, and its first word
// (the verb a small model sometimes invents) is in the source or is a plain common verb.
export function groundedLine(line: string, source: string, maxWords: number): boolean {
  if (words(line) === 0 || words(line) > maxWords) return false;
  if (ungroundedTerms(line, source).length > 0) return false;
  const first = line.split(/\s+/)[0].toLowerCase().replace(/[^a-z-]/g, "");
  return first.length < 3 || COMMON_VERBS.has(first) || source.toLowerCase().includes(first) || !/(ed|ing)$/.test(first);
}

async function readRole(block: Block): Promise<ExperienceEntry> {
  const headerText = block.header.join("\n");
  const range = findDateRange(headerText);
  const code = codeCompanyTitle(block.header.join(" | "), range?.text ?? null);
  const fallbackSummaries = block.bullets.map((b) => shortLine(b));

  const entry: ExperienceEntry = {
    company: code.company,
    title: code.title,
    location: null,
    startDate: range?.start ?? null,
    endDate: range?.end ?? null,
    employmentType: employmentType(headerText),
    summary: null,
    bullets: block.bullets,
    bulletSummaries: fallbackSummaries,
  };

  const prompt = `${headerText}\n\nBullets:\n${block.bullets.map((b, i) => `${i + 1}. ${b}`).join("\n")}`;
  const answer = await llmJson(roleSchema, SYSTEM, prompt);
  if (!answer) {
    entry.summary = fallbackSummaries[0] ?? null;
    return entry;
  }

  // Company, title and location must be written in the role's header.
  if (appearsIn(answer.company, headerText)) entry.company = tidy(answer.company);
  if (answer.title && appearsIn(answer.title, headerText)) entry.title = tidy(answer.title);
  if (answer.location && appearsIn(answer.location, headerText) && !appearsIn(answer.location, entry.company)) {
    entry.location = tidy(answer.location);
  }
  fixCompanyTitle(entry, code);
  entry.employmentType ??= employmentType(`${entry.title ?? ""}`);

  // One summary per bullet, each grounded in its own bullet; otherwise that bullet's first words.
  entry.bulletSummaries = block.bullets.map((bullet, i) => {
    const line = answer.bulletSummaries[i]?.trim().replace(/\.$/, "");
    return line && answer.bulletSummaries.length === block.bullets.length && groundedLine(line, bullet, 12) ? line : fallbackSummaries[i];
  });

  const roleText = `${headerText}\n${block.bullets.join("\n")}`;
  const summary = answer.summary.trim();
  entry.summary = groundedLine(summary, roleText, 45) ? summary : (entry.bulletSummaries[0] ?? null);
  return entry;
}

export function splitRoles(lines: string[]): Block[] {
  return toBlocks(toItems(lines))
    .map(bulletsFromParagraph)
    .filter((b) => b.header.length > 0);
}

export async function extractExperience(lines: string[]): Promise<ExperienceEntry[]> {
  const entries: ExperienceEntry[] = [];
  // One model call per role, one after another: a small local model is fastest with one request at a time.
  for (const block of splitRoles(lines)) entries.push(await readRole(block));
  return entries;
}
