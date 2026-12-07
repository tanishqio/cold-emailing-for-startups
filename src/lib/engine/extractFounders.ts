import { z } from "zod";
import type { Page } from "@/lib/engine/fetchPages";
import { isIndianCity } from "@/lib/engine/indiaCheck";
import { nameMatches } from "@/lib/engine/names";
import type { StructuredFounder } from "@/lib/engine/siteSignals";
import { ollamaJson } from "@/lib/engine/ollama";

const factsSchema = z.object({
  // maxLength also limits what the model can generate, so a looping reply stops early.
  description: z.string().max(200).nullable(),
  sector: z.string().max(60).nullable(),
  city: z.string().max(60).nullable(),
  country: z.string().max(60).nullable(),
  founders: z
    .array(
      z.object({
        name: z.string().max(80),
        role: z.string().max(80).nullable(),
        evidence: z.string().max(300).nullable(),
        bio: z.string().max(300).nullable(),
        education: z.array(z.object({ institution: z.string().max(120), degree: z.string().max(80).nullable() })).max(5),
        pastCompanies: z.array(z.string().max(80)).max(8),
      }),
    )
    .max(6),
});
const factsJsonSchema = z.toJSONSchema(factsSchema);
type RawFacts = z.infer<typeof factsSchema>;

export type FounderFact = {
  name: string;
  role: string | null;
  bio: string | null;
  education: { institution: string; degree: string | null }[];
  pastCompanies: string[];
  sourceUrls: string[];
  evidence: string | null; // the model's quote, kept only if it is on the page word for word
  from: "model" | "structured_data";
};
export type CompanyFacts = Omit<RawFacts, "founders"> & { founders: FounderFact[] };
export type DroppedFounder = { name: string; reason: string };
export type FactsResult =
  | { status: "ok"; facts: CompanyFacts; droppedFounders: DroppedFounder[] }
  | { status: "skipped" | "failed"; reason: string };

const SYSTEM_PROMPT = `You extract facts about one company from its own web pages.
Rules:
- Extract only what the text says. Never guess or add outside knowledge.
- founders: only people the text describes as founder, co-founder, CEO, CTO, COO or a similar top role. Skip employees, investors, advisors and customers.
- Copy names, colleges and company names exactly as written. A founder's name is the person's own full name only, never a college, title or description.
- Team pages often read "<Name> <Role> <College> <short bio>", for example "Asha Rao Co-founder & CTO IIT Madras Built ...": there the name is "Asha Rao", the role is "Co-founder & CTO" and "IIT Madras" is education.
- evidence: copy, word for word, the short passage that names the person and their role.
- education and pastCompanies: only what the text says about that same person.
- description: one short line on what the company does, from the text.
- sector: the company's industry in one or two words, from the text.
- city: the one city where the company is based, only if the text says so.
- bio: at most two short sentences about the person, from the text.
- Use null for unknown values and empty arrays for unknown lists.`;

const MAX_PAGE_CHARS = 6000;
export const FOUNDER_ROLE_RE = /\b(co ?founder|founder|founding|ceo|cto|coo|cfo|cpo|chief [a-z]+ officer|managing director|president|chairman|chairperson)\b/;
const LIKELY_FOUNDER_PAGE_RE = /about|team|founder|company|leadership|people|story/i;
const FOUNDER_MENTION_RE = /co-?founder|founder|\bceo\b/i;
// How far after a founder's name their own facts can be (stops earlier at the next founder's name).
const WINDOW_AFTER = 400;
const WINDOW_BEFORE = 60; // "Co-founder & CEO: Asha Rao" puts the role first

type Source = { url: string; text: string };
type NormSource = { url: string; text: string };

// Founders and company facts from the company's OWN pages only. The model only
// proposes; the grounding below decides what is kept.
export async function extractFounders(
  companyName: string,
  pages: Page[],
  structuredFounders: StructuredFounder[],
): Promise<FactsResult> {
  const sources = pickSources(pages);
  const prompt = `Company: ${companyName}\n\n` + sources.map((s) => `Source: ${s.url}\n${s.text}`).join("\n\n");

  const reply = await ollamaJson(SYSTEM_PROMPT, prompt, factsSchema, factsJsonSchema);
  if (reply.status !== "ok") return reply;

  // Ground against the full page texts, not just the part the model saw.
  const all = pages.map((p) => ({ url: p.url, text: norm(p.text) }));
  return ground(companyName, reply.data, all, structuredFounders);
}

// Pages that mention a founder or CEO first (cut to start near the first
// mention), then about/team pages, then the homepage, then the rest.
function pickSources(pages: Page[]): Source[] {
  const mention = (p: Page) => p.text.search(FOUNDER_MENTION_RE);
  const isHome = (p: Page) => new URL(p.url).pathname === "/";
  const isAbout = (p: Page) => LIKELY_FOUNDER_PAGE_RE.test(new URL(p.url).pathname);
  const rank = (p: Page) => (mention(p) >= 0 ? 0 : isAbout(p) ? 1 : isHome(p) ? 2 : 3);
  const ordered = [...pages].sort((a, b) => rank(a) - rank(b));

  const sources: Source[] = [];
  let budget = MAX_PAGE_CHARS;
  for (const page of ordered) {
    if (budget <= 200) break;
    const start = Math.max(0, mention(page) - 1500);
    const text = page.text.slice(start, start + budget);
    sources.push({ url: page.url, text });
    budget -= text.length;
  }
  return sources;
}

// The grounding check. A founder is kept only if their name is on one of the
// company's pages AND a founder role (founder, CEO, CTO ...) is written next to
// it. A college or past company is kept only if it is written in that person's
// own stretch of text (from their name up to the next founder's name), so facts
// cannot jump from one person to another.
function ground(
  companyName: string,
  facts: RawFacts,
  sources: NormSource[],
  structuredFounders: StructuredFounder[],
): FactsResult {
  const appears = (value: string | null) => !!value && norm(value).length > 1 && sources.some((s) => s.text.includes(norm(value)));
  const proposed = facts.founders.map((f) => withoutTitle(f.name));
  const founders: FounderFact[] = [];
  const dropped: DroppedFounder[] = [];
  const drop = (name: string, reason: string) => dropped.push({ name, reason });

  for (const raw of facts.founders) {
    const name = withoutTitle(raw.name);
    if (!looksLikePerson(name) || looksLikeCompany(name, companyName)) { drop(raw.name, "not a person's name"); continue; }
    if (founders.some((f) => norm(f.name) === norm(name))) continue;

    const spot = findWindow(name, proposed, sources);
    if (!spot) { drop(name, "name not on the company's pages"); continue; }

    const evidence = verifiedEvidence(raw.evidence, name, sources);
    const roleMatch = spot.roleWindow.match(FOUNDER_ROLE_RE) ?? (evidence ? norm(evidence).match(FOUNDER_ROLE_RE) : null);
    if (!roleMatch) { drop(name, "no founder role written next to the name"); continue; }

    const role = clean(raw.role);
    // "Co-Founder, Mcaffeine" on a testimonial is the founder of a customer, not of this company.
    const otherCompany = role ? /(?:,|\bat\b|\bof\b|@)\s*([\p{L}][\p{L}\p{N}&.' -]{1,40})$/u.exec(role)?.[1]?.trim() : null;
    if (otherCompany && !nameMatches(companyName, otherCompany)) { drop(name, `founder of another company (${otherCompany})`); continue; }
    founders.push({
      name,
      role: role && spot.roleWindow.includes(norm(role)) ? role : titleWords(roleMatch[1]),
      bio: bioFromWindow(clean(raw.bio), spot.factWindow),
      education: raw.education
        .filter((e) => spot.factWindow.includes(norm(e.institution)))
        .map((e) => ({ institution: e.institution.trim(), degree: e.degree && spot.factWindow.includes(norm(e.degree)) ? e.degree : null })),
      pastCompanies: raw.pastCompanies.filter((c) => spot.factWindow.includes(norm(c)) && norm(c) !== norm(companyName)),
      sourceUrls: sources.filter((s) => s.text.includes(norm(name))).map((s) => s.url),
      evidence,
      from: "model",
    });
  }

  // Founders named in the site's own schema.org data are kept as they are.
  for (const f of structuredFounders) {
    const name = withoutTitle(f.name);
    if (!looksLikePerson(name) || founders.some((x) => norm(x.name) === norm(name))) continue;
    founders.push({ name, role: f.jobTitle ? `Founder, ${f.jobTitle}` : "Founder", bio: null, education: [], pastCompanies: [], sourceUrls: [f.url], evidence: null, from: "structured_data" });
  }

  // A city must be a city: "India" or "Remote" is not one.
  const city = appears(facts.city) && !/^(india|remote|global)$/i.test(facts.city?.trim() ?? "") ? facts.city : null;
  const country = appears(facts.country) ? facts.country : isIndianCity(city) ? "India" : null;
  return {
    status: "ok",
    facts: { description: clean(facts.description), sector: clean(facts.sector), city, country, founders },
    droppedFounders: dropped,
  };
}

// The stretch of page text that belongs to one person: from their name up to the
// next proposed founder's name (or WINDOW_AFTER characters), plus a little before
// it for the role. Picks the page where a founder role is closest to the name.
function findWindow(name: string, allNames: string[], sources: NormSource[]) {
  const n = norm(name);
  const others = allNames.map(norm).filter((o) => o && o !== n);
  let fallback: { roleWindow: string; factWindow: string } | null = null;

  for (const s of sources) {
    for (let idx = s.text.indexOf(n); idx >= 0; idx = s.text.indexOf(n, idx + 1)) {
      const after = idx + n.length;
      const nextOther = Math.min(...others.map((o) => s.text.indexOf(o, after)).filter((i) => i >= 0), after + WINDOW_AFTER);
      const prevOther = Math.max(
        0,
        ...others.map((o) => {
          const i = s.text.lastIndexOf(o, idx - 1);
          return i >= 0 && i < idx ? i + o.length : 0;
        }),
      );
      const roleStart = Math.max(idx - WINDOW_BEFORE, prevOther);
      const window = { roleWindow: s.text.slice(roleStart, nextOther), factWindow: s.text.slice(idx, nextOther) };
      if (FOUNDER_ROLE_RE.test(window.roleWindow)) return window;
      fallback ??= window;
    }
  }
  return fallback;
}

// The model's quote, only if it is on a page word for word and names the person.
function verifiedEvidence(evidence: string | null, name: string, sources: NormSource[]): string | null {
  const quote = clean(evidence);
  if (!quote || !norm(quote).includes(norm(name))) return null;
  return sources.some((s) => s.text.includes(norm(quote))) ? quote : null;
}

// The model's bio, kept only if most of its words are in that person's own text.
function bioFromWindow(bio: string | null, window: string): string | null {
  if (!bio) return null;
  const words = norm(bio).split(" ").filter((w) => w.length > 3);
  const inWindow = words.filter((w) => window.includes(w)).length;
  return words.length && inWindow / words.length >= 0.6 ? wholeSentences(bio) : null;
}

// Small models sometimes write the string "null" instead of null.
function clean(value: string | null): string | null {
  const text = value?.trim() ?? "";
  return text && !/^(null|none|n\/a|unknown|not mentioned)$/i.test(text) ? text : null;
}

// "Infusyx Services Private Limited" is the company, not a founder.
export function looksLikeCompany(name: string, companyName: string): boolean {
  const n = norm(name);
  return n.includes(norm(companyName)) || /\b(private|limited|pvt|ltd|llp|inc|technologies|solutions)\b/.test(n);
}

// A person's name: 1 to 5 words of letters, no digits or brackets, and not a
// college or a phrase like "IIM alumni" (small models sometimes put those in name).
export function looksLikePerson(name: string): boolean {
  const plainWords = /^\p{L}[\p{L}.'-]*(\s+\p{L}[\p{L}.'-]*){0,4}$/u.test(name);
  const institution = /\b(iit|iim|nit|bits|university|college|institute|school|alumni|team|founders?)\b/i.test(name);
  return plainWords && !institution && name.includes(" ");
}

// "Dr Pooja Phogat" -> "Pooja Phogat": titles would spoil email patterns in 3B.
export function withoutTitle(name: string): string {
  return name.trim().replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, "");
}

// The length limit can cut a bio mid-word; keep it up to the last full sentence.
function wholeSentences(bio: string): string {
  const end = bio.lastIndexOf(". ");
  return /[.!?]$/.test(bio) || end < 40 ? bio : bio.slice(0, end + 1);
}

function titleWords(value: string): string {
  return value.replace(/\b\w/g, (c) => c.toUpperCase());
}

// Lowercase, punctuation to spaces, single spaces: "Pooja  Phogat," -> "pooja phogat"
export function norm(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
