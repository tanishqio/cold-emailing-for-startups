import { z } from "zod";
import { FOUNDER_ROLE_RE, looksLikeCompany, looksLikePerson, norm, withoutTitle } from "@/lib/engine/extractFounders";
import { nameMatches } from "@/lib/engine/names";
import { ollamaJson } from "@/lib/engine/ollama";

// A claim that a person founded or runs this startup, read from one text
// (a search result or a third-party page), with the exact passage that says it.
export type Via = "search" | "news" | "accelerator" | "wayback";
export type FounderClaim = { name: string; role: string; quote: string; via: Via; sourceUrl: string; sourceHost: string };
export type DroppedClaim = { name: string; reason: string; sourceUrl: string };
export type TextSource = { url: string; host: string; text: string; via: Via };

const claimsSchema = z.object({
  people: z
    .array(
      z.object({
        name: z.string().max(80),
        role: z.string().max(80),
        quote: z.string().max(300),
        source: z.number().int(),
      }),
    )
    .max(8),
});
const claimsJsonSchema = z.toJSONSchema(claimsSchema);

const systemPrompt = (company: string) => `You read short texts and find who founded or runs the company "${company}".
Rules:
- List only people the text says are a founder, co-founder, CEO, CTO, COO or managing director OF "${company}".
- Skip people of any other company, investors, customers and employees.
- name: the person's full name exactly as written. role: their role as written.
- quote: copy word for word the passage (at most 25 words) that says it.
- source: the number of the text the quote comes from.
- Return an empty list if no text says it.`;

// Parses search result titles like "Pooja Phogat - Founder & CEO - Krystelis | LinkedIn".
// Code only; nothing is fetched.
export function claimsFromTitles(company: string, hits: { title: string; link: string; host: string; text: string }[]): FounderClaim[] {
  const claims: FounderClaim[] = [];
  for (const hit of hits) {
    const parts = hit.title.split(/\s+[-–—|·]\s+|\s*\|\s*/).map((p) => p.trim()).filter(Boolean);
    // Titles like "Aniket Shah Email & Phone ..." come from contact-data pages: the extra words are not the name.
    const person = withoutTitle((parts[0] ?? "").replace(/\s+(email|e-mail|phone|contact|profile|linkedin|net worth|wiki)\b.*$/i, ""));
    const role = parts.slice(1).find((p) => FOUNDER_ROLE_RE.test(norm(p)));
    if (!person || !role || !looksLikePerson(person)) continue;
    if (!parts.some((p) => nameMatches(company, p))) continue;
    claims.push({ name: person, role, quote: hit.title, via: "search", sourceUrl: hit.link, sourceHost: hit.host });
  }
  return claims;
}

// The local model proposes claims from texts; groundClaims keeps only the ones the text proves.
export async function claimsFromTexts(company: string, sources: TextSource[]) {
  if (sources.length === 0) return { claims: [] as FounderClaim[], dropped: [] as DroppedClaim[], llm: "not_run" };
  const prompt = sources.map((s, i) => `[${i + 1}] (${s.url})\n${s.text}`).join("\n\n");
  const reply = await ollamaJson(systemPrompt(company), prompt, claimsSchema, claimsJsonSchema);
  if (reply.status !== "ok") return { claims: [], dropped: [], llm: reply.status };

  const claims: FounderClaim[] = [];
  const dropped: DroppedClaim[] = [];
  for (const p of reply.data.people) {
    const source = sources[p.source - 1] ?? sources.find((s) => norm(s.text).includes(norm(p.quote)));
    if (!source) { dropped.push({ name: p.name, reason: "quote not in any text", sourceUrl: "" }); continue; }
    const reason = groundClaim(company, p.name, p.quote, source.text);
    if (reason) { dropped.push({ name: p.name, reason, sourceUrl: source.url }); continue; }
    claims.push({ name: withoutTitle(p.name), role: p.role, quote: p.quote, via: source.via, sourceUrl: source.url, sourceHost: source.host });
  }
  return { claims, dropped, llm: "ok" };
}

// Rule 1: the quote is in the text word for word, names the person and a founder
// role, the startup's name is written close to it, and the role is not "founder of"
// another company. Returns why a claim fails, or null when it holds.
export function groundClaim(company: string, rawName: string, quote: string, text: string): string | null {
  const name = withoutTitle(rawName);
  if (!looksLikePerson(name) || looksLikeCompany(name, company)) return "not a person's name";
  const t = norm(text);
  const q = norm(quote);
  const at = t.indexOf(q);
  if (!q || at < 0) return "quote not in the text word for word";
  if (!q.includes(norm(name))) return "quote does not name the person";
  if (!FOUNDER_ROLE_RE.test(q)) return "no founder role in the quote";
  if (!nameMatches(company, t.slice(Math.max(0, at - 400), at + q.length + 400))) return "startup's name not next to the quote";
  const other = /\b(?:co ?founder|founder|ceo|cto|coo|managing director)\b(?: and [a-z]+)?(?: [a-z]+)? (?:of|at) ([a-z0-9]+(?: [a-z0-9]+)?)/.exec(q);
  if (other && !nameMatches(company, other[1])) return `role at another company (${other[1]})`;
  return null;
}

// Rule 2: the text is about OUR company, not a same-name one: it mentions the
// confirmed domain, the MCA legal name, the city, or words from our description.
export type CompanyHints = { domain: string; legalName: string | null; city: string | null; keywords: string[] };

export function aboutCompany(text: string, hints: CompanyHints): string[] {
  const t = text.toLowerCase();
  const found: string[] = [];
  if (t.includes(hints.domain)) found.push(`domain ${hints.domain}`);
  if (hints.legalName && norm(t).includes(norm(hints.legalName.replace(/ private limited$/i, "")))) found.push("MCA legal name");
  if (hints.city && t.includes(hints.city.toLowerCase())) found.push(`city ${hints.city}`);
  const words = hints.keywords.filter((k) => t.includes(k));
  if (words.length >= 2) found.push(`description words (${words.slice(0, 3).join(", ")})`);
  return found;
}

const STOP = new Set(["provides", "company", "solutions", "platform", "services", "service", "products", "product", "business", "businesses", "helps", "through", "across", "including", "offering", "offers", "based", "india", "indian", "global", "industry", "customers", "digital"]);

export function companyHints(s: { domain: string; city: string | null; description: string | null; sector: string | null; sourceUrls: string[] }): CompanyHints {
  const mca = s.sourceUrls.find((u) => u.startsWith("mca: ") && !u.includes("possible match"));
  const legalName = mca ? mca.replace(/^mca: [A-Z0-9]+ /, "").replace(/,.*$/, "") : null;
  const text = `${s.description ?? ""} ${s.sector ?? ""}`.toLowerCase();
  const keywords = [...new Set(text.match(/[a-z]{6,}/g) ?? [])].filter((w) => !STOP.has(w)).slice(0, 8);
  const city = s.city?.split(",")[0].trim() || null;
  return { domain: s.domain, legalName, city: city && !/^india$/i.test(city) ? city : null, keywords };
}
