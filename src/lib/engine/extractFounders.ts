import { z } from "zod";
import type { Page } from "@/lib/engine/fetchPages";
import { isIndianCity } from "@/lib/engine/indiaCheck";
import { ollamaJson } from "@/lib/engine/ollama";
import type { Snippet } from "@/lib/engine/search";

const factsSchema = z.object({
  // maxLength also limits what the model can generate, so a looping reply stops early.
  description: z.string().max(200).nullable(),
  sector: z.string().max(60).nullable(),
  city: z.string().max(60).nullable(),
  country: z.string().max(60).nullable(),
  founders: z.array(
    z.object({
      name: z.string().max(80),
      role: z.string().max(80).nullable(),
      bio: z.string().max(300).nullable(),
      education: z.array(z.object({ institution: z.string().max(120), degree: z.string().max(80).nullable() })).max(5),
      pastCompanies: z.array(z.string().max(80)).max(8),
    }),
  ).max(6),
});
const factsJsonSchema = z.toJSONSchema(factsSchema);

export type FounderFact = z.infer<typeof factsSchema>["founders"][number] & { sourceUrls: string[] };
export type CompanyFacts = Omit<z.infer<typeof factsSchema>, "founders"> & { founders: FounderFact[] };
export type FactsResult =
  | { status: "ok"; facts: CompanyFacts; droppedFounders: string[] }
  | { status: "skipped" | "failed"; reason: string };

const SYSTEM_PROMPT = `You extract facts about one company from its own web pages.
Rules:
- Extract only what the text says. Never guess or add outside knowledge.
- founders: only people the text describes as founder, co-founder, CEO, CTO, COO or a similar top role. Skip employees, investors, advisors and customers.
- Copy names, colleges and company names exactly as written. A founder's name is the person's own full name only, never a college, title or description.
- Team pages often read "<Name> <Role> <College> <short bio>", for example "Asha Rao Co-founder & CTO IIT Madras Built ...": there the name is "Asha Rao", the role is "Co-founder & CTO" and "IIT Madras" is education.
- description: one short line on what the company does, from the text.
- sector: the company's industry in one or two words, from the text.
- city: the one city where the company is based, only if the text says so.
- bio: at most two short sentences about the person, from the text.
- Use null for unknown values and empty arrays for unknown lists.`;

const MAX_PAGE_CHARS = 6000;
const MAX_SNIPPET_CHARS = 1500;
const FOUNDER_ROLE_RE = /found|ceo|cto|coo|cfo|chief|managing director|president/i;
const LIKELY_FOUNDER_PAGE_RE = /about|team|founder|company|leadership|people|story/i;
const FOUNDER_MENTION_RE = /co-?founder|founder|\bceo\b/i;

type Source = { url: string; text: string };

export async function extractFounders(companyName: string, pages: Page[], snippets: Snippet[]): Promise<FactsResult> {
  const sources = pickSources(pages, snippets);
  const prompt =
    `Company: ${companyName}\n\n` + sources.map((s) => `Source: ${s.url}\n${s.text}`).join("\n\n");

  const reply = await ollamaJson(SYSTEM_PROMPT, prompt, factsSchema, factsJsonSchema);
  if (reply.status !== "ok") return reply;
  return ground(companyName, reply.data, sources);
}

// Pages that mention a founder or CEO first (cut to start near the first
// mention), then about/team pages, then the homepage, then the rest.
function pickSources(pages: Page[], snippets: Snippet[]): Source[] {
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

  let snippetBudget = MAX_SNIPPET_CHARS;
  for (const snippet of snippets) {
    if (snippetBudget <= 0) break;
    sources.push({ url: snippet.url, text: snippet.text.slice(0, snippetBudget) });
    snippetBudget -= snippet.text.length;
  }
  return sources;
}

// The grounding check: anything the model returns that is not written in the
// sources is dropped, so the engine never stores an invented founder or college.
function ground(
  companyName: string,
  facts: z.infer<typeof factsSchema>,
  sources: Source[],
): FactsResult {
  const normalized = sources.map((s) => ({ url: s.url, text: norm(s.text) }));
  const appears = (value: string | null) => !!value && norm(value).length > 1 && normalized.some((s) => s.text.includes(norm(value)));
  const urlsMentioning = (value: string) => normalized.filter((s) => s.text.includes(norm(value))).map((s) => s.url);

  const founders: FounderFact[] = [];
  const dropped: string[] = [];
  for (const raw of facts.founders) {
    const name = withoutTitle(raw.name);
    const role = clean(raw.role);
    const bio = clean(raw.bio);
    const isFounderRole = FOUNDER_ROLE_RE.test(`${role ?? ""} ${bio ?? ""}`);
    const isNew = !founders.some((x) => norm(x.name) === norm(name));
    if (!appears(name) || !isFounderRole || !looksLikePerson(name) || looksLikeCompany(name, companyName) || !isNew) {
      dropped.push(raw.name);
      continue;
    }
    founders.push({
      name,
      role,
      bio: wholeSentences(bio),
      education: raw.education
        .filter((e) => appears(e.institution))
        .map((e) => ({ institution: e.institution.trim(), degree: appears(e.degree) ? e.degree : null })),
      pastCompanies: raw.pastCompanies.filter((c) => appears(c) && norm(c) !== norm(companyName)),
      sourceUrls: urlsMentioning(name),
    });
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

// Small models sometimes write the string "null" instead of null.
function clean(value: string | null): string | null {
  const text = value?.trim() ?? "";
  return text && !/^(null|none|n\/a|unknown|not mentioned)$/i.test(text) ? text : null;
}

// "Infusyx Services Private Limited" is the company, not a founder.
function looksLikeCompany(name: string, companyName: string): boolean {
  const n = norm(name);
  return n.includes(norm(companyName)) || /\b(private|limited|pvt|ltd|llp|inc|technologies|solutions)\b/.test(n);
}

// A person's name: 1 to 5 words of letters, no digits or brackets, and not a
// college or a phrase like "IIM alumni" (small models sometimes put those in name).
function looksLikePerson(name: string): boolean {
  const plainWords = /^\p{L}[\p{L}.'-]*(\s+\p{L}[\p{L}.'-]*){0,4}$/u.test(name);
  const institution = /\b(iit|iim|nit|bits|university|college|institute|school|alumni|team|founders?)\b/i.test(name);
  return plainWords && !institution;
}

// "Dr Pooja Phogat" -> "Pooja Phogat": titles would spoil email patterns in 3B.
function withoutTitle(name: string): string {
  return name.trim().replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, "");
}

// The length limit can cut a bio mid-word; keep it up to the last full sentence.
function wholeSentences(bio: string | null): string | null {
  const text = bio?.trim() ?? "";
  if (!text) return null;
  const end = text.lastIndexOf(". ");
  return /[.!?]$/.test(text) || end < 40 ? text : text.slice(0, end + 1);
}

// Lowercase, punctuation to spaces, single spaces: "Pooja  Phogat," -> "pooja phogat"
function norm(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
