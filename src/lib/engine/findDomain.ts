import { z } from "zod";
import { dnsCheck } from "@/lib/engine/dnsCheck";
import { fetchPage, pageInfo, type PageInfo } from "@/lib/engine/fetchPages";
import { ollamaJson } from "@/lib/engine/ollama";
import { searchCompany, type Snippet } from "@/lib/engine/search";

export type DomainMethod = "form" | "search" | "guess" | "llm_pick";

export type DomainResult = {
  domain: string | null;
  website: string | null;
  method: DomainMethod | null;
  evidence: string | null;
  flags: string[];
  snippets: Snippet[];
  searchesUsed: number;
};

type Candidate = { domain: string; website: string; info: PageInfo; strong: boolean };

// Words that say little about which company it is, ignored when comparing names.
const FILLER_WORDS = new Set(["labs", "lab", "ai", "technologies", "technology", "tech", "the", "pvt", "ltd", "private", "limited", "inc", "india"]);
// Names that are ordinary words: a page merely containing them proves nothing.
const COMMON_WORDS = new Set(["real time", "gain", "swish", "nudge", "coy", "timbre", "aleph", "kedge", "stan", "elip", "amber", "minimi"]);

// Search first (if a key is set), then guessing from the name.
export async function findDomain(name: string): Promise<DomainResult> {
  const result: DomainResult = { domain: null, website: null, method: null, evidence: null, flags: [], snippets: [], searchesUsed: 0 };

  const search = await searchCompany(name);
  if (search) {
    result.searchesUsed = 1;
    result.snippets = search.snippets;
    const picked = await confirmCandidates(name, search.domains);
    if (picked) return { ...result, ...picked, method: picked.method ?? "search" };
  }

  const picked = await confirmCandidates(name, guessDomains(name));
  if (picked) return { ...result, ...picked, method: picked.method ?? "guess" };

  result.flags.push(isAmbiguous(name) ? "ambiguous_name" : "no_website");
  return result;
}

// Checks candidates in order and stops at the first strong match. Several weaker
// matches go to the local model to pick one.
async function confirmCandidates(name: string, domains: string[]) {
  const matches: Candidate[] = [];
  for (const domain of domains) {
    const candidate = await checkCandidate(name, domain);
    if (!candidate) continue;
    if (candidate.strong) return picked(candidate, null);
    matches.push(candidate);
  }

  // A short or common name needs a strong match; a loose one is too likely wrong.
  if (matches.length === 0 || isAmbiguous(name)) return null;
  if (matches.length === 1) return picked(matches[0], null);

  const choice = await llmPick(name, matches);
  return choice ? picked(choice, "llm_pick") : null;
}

function picked(candidate: Candidate, method: DomainMethod | null) {
  return { domain: candidate.domain, website: candidate.website, evidence: candidate.website, method };
}

// A live domain (A + MX records) whose homepage carries the company name.
async function checkCandidate(name: string, domain: string): Promise<Candidate | null> {
  const dns = await dnsCheck(domain);
  if (!dns.hasA || dns.mxHosts.length === 0) return null;

  const home = (await fetchPage(`https://${domain}/`)) ?? (await fetchPage(`http://${domain}/`));
  if (!home || !home.html) return null;

  const info = pageInfo(home);
  const inTitle = nameMatches(name, info.title) || nameMatches(name, info.siteName);
  if (!inTitle && !nameMatches(name, info.h1)) return null;

  // Strong: the name is in the title or site name AND the domain is the name itself.
  const label = domain.split(".")[0];
  const strong = inTitle && nameVariants(name).includes(label);
  return { domain, website: new URL(home.url).origin, info, strong };
}

async function llmPick(name: string, candidates: Candidate[]): Promise<Candidate | null> {
  const domains = candidates.map((c) => c.domain);
  const options: [string, ...string[]] = ["none", ...domains];
  const list = candidates
    .map((c) => `Domain: ${c.domain}\nTitle: ${c.info.title}\nText: ${c.info.text.slice(0, 300)}`)
    .join("\n\n");

  const reply = await ollamaJson(
    'You pick which website belongs to a given company. Answer with one of the listed domains, or "none" if none clearly belongs to it.',
    `Company: ${name}\n\n${list}`,
    z.object({ domain: z.enum(options) }),
    { type: "object", properties: { domain: { type: "string", enum: options } }, required: ["domain"] },
  );
  if (reply.status !== "ok" || reply.data.domain === "none") return null;
  return candidates.find((c) => c.domain === reply.data.domain) ?? null;
}

// ---------- name helpers ----------

// "Fast Code AI" -> ["fastcodeai", "fastcode"]; "Guardex.ai" -> ["guardexai", "guardex"]
export function nameVariants(name: string): string[] {
  const words = name.toLowerCase().replace(/\.(ai|io)$/, " $1").split(/[^a-z0-9]+/).filter(Boolean);
  const full = words.join("");
  const core = words.filter((w) => !FILLER_WORDS.has(w)).join("");
  return [...new Set([full, core].filter(Boolean))];
}

// True if the text contains the company name, ignoring case, punctuation and filler words.
export function nameMatches(name: string, text: string): boolean {
  const squashed = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  return squashed.length > 0 && nameVariants(name).some((v) => v.length > 0 && squashed.includes(v));
}

export function isAmbiguous(name: string): boolean {
  const full = nameVariants(name)[0] ?? "";
  return full.length <= 3 || COMMON_WORDS.has(name.trim().toLowerCase());
}

// Candidate domains built from the name, most likely first.
export function guessDomains(name: string): string[] {
  const exact = /\.(ai|io)$/i.test(name.trim()) ? [name.trim().toLowerCase()] : [];
  const guesses = nameVariants(name).flatMap((n) => [
    `${n}.com`,
    `${n}.ai`,
    `${n}.in`,
    `${n}.io`,
    `${n}.co`,
    `${n}.tech`,
    ...(n.endsWith("ai") ? [] : [`${n}ai.com`]),
    `get${n}.com`,
    `try${n}.com`,
    ...(n.endsWith("labs") ? [] : [`${n}labs.com`]),
    `${n}hq.com`,
  ]);
  return [...new Set([...exact, ...guesses])];
}
