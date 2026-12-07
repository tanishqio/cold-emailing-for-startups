import { mcaByName, mcaEnabled, type McaMatch } from "@/lib/engine/mca";
import { guessDomains, isAmbiguous, titleCase } from "@/lib/engine/names";
import { scoreCandidate, type Candidate } from "@/lib/engine/scoreCandidate";
import { searchDomains } from "@/lib/engine/search";

export type DomainMethod = "form" | "search" | "guess";

export type DomainDecision = {
  status: "confirmed" | "needs_review" | "not_found";
  chosen: Candidate | null;
  candidates: Candidate[]; // every scored candidate, best first
  flags: string[];
  searchesUsed: number;
  mcaByName: McaMatch | null;
};

// Score needed to accept a site without a person checking it.
export const ACCEPT_SCORE = 6;
const ACCEPT_SCORE_AMBIGUOUS = 8; // short or common-word names
const REVIEW_SCORE = 3; // between this and the accept score: a person should check
const CLEAR_MARGIN = 2; // the winner must beat the runner-up by this much
const SEARCH_CANDIDATES = 5;

// Collects candidate domains from up to two searches and from guesses, scores
// every live one, and accepts the best only if it is clearly good enough.
export async function findDomain(name: string): Promise<DomainDecision> {
  const scored = new Map<string, Candidate>();
  const tried = new Set<string>();
  let searchesUsed = 0;

  const tryDomains = async (domains: string[], source: Candidate["source"], ranked: boolean, mca: McaMatch | null) => {
    for (const [i, domain] of domains.entries()) {
      if (tried.has(domain)) continue;
      tried.add(domain);
      const candidate = await scoreCandidate({ name, domain, source, searchRank: ranked ? i + 1 : null, mcaByName: mca });
      // Two domains that redirect to the same site count once.
      if (candidate && !scored.has(candidate.domain)) scored.set(candidate.domain, candidate);
    }
  };

  // An Indian company with this name in the MCA register: India evidence and a
  // legal name for a second search.
  const mca = mcaEnabled() ? await mcaByName(name) : null;

  const first = await searchDomains(`"${name}" startup India`);
  if (first) searchesUsed++;
  await tryDomains((first ?? []).slice(0, SEARCH_CANDIDATES), "search", true, mca);
  if (!isClearWin(name, sorted(scored))) await tryDomains(guessDomains(name), "guess", false, mca);

  // Second search with the registered legal name, when the first round was not enough.
  if (!isClearWin(name, sorted(scored)) && mca) {
    const second = await searchDomains(`"${titleCase(mca.record.legalName)}"`);
    if (second) searchesUsed++;
    await tryDomains((second ?? []).slice(0, SEARCH_CANDIDATES), "search", true, mca);
  }

  const candidates = sorted(scored);
  const [best] = candidates;
  const base = { candidates, searchesUsed, mcaByName: mca };

  if (!best || best.score < REVIEW_SCORE) {
    return { ...base, status: "not_found", chosen: null, flags: [isAmbiguous(name) ? "ambiguous_name" : "no_website"] };
  }
  if (isClearWin(name, candidates)) return { ...base, status: "confirmed", chosen: best, flags: [] };
  return { ...base, status: "needs_review", chosen: best, flags: ["needs_review"] };
}

function isClearWin(name: string, candidates: Candidate[]): boolean {
  const [best, second] = candidates;
  const needed = isAmbiguous(name) ? ACCEPT_SCORE_AMBIGUOUS : ACCEPT_SCORE;
  return !!best && best.score >= needed && (!second || best.score - second.score >= CLEAR_MARGIN);
}

function sorted(scored: Map<string, Candidate>): Candidate[] {
  return [...scored.values()].sort((a, b) => b.score - a.score);
}
