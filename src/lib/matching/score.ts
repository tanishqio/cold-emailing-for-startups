import { companyKey, institutionKey } from "@/lib/normalize";
import { cityKey, cityLabel } from "@/lib/matching/places";
import { rolePoints } from "@/lib/matching/roles";
import { sectorLabel, sectorMatch } from "@/lib/matching/sectors";
import type { Breakdown, FounderCandidate, MatchLabel, ScoreResult, SharedFact, UserFacts } from "@/lib/matching/types";

// The score out of 100. Pure function: no database, no network, same input gives the same output.
//
// | Signal                | Points | Rule                                                    |
// | Same college          | 25     | same institution key; 20, +5 if the years overlap       |
// | Same past company     | 20     | same company key                                        |
// | Skills to startup fit  | 20     | embeddings or keyword overlap (fit.ts)                  |
// | Sector match          | 15     | exact 15, related 8                                     |
// | Role fit              | 10     | SDE/AI/Data: CTO 10, CEO 6. Product: CEO 10             |
// | Location              | 5      | same city 5, remote OK 3                                |
// | Reachability          | 5      | email confidence high 5, medium 3, low 1, none 0        |

export const WEIGHTS = { college: 25, collegeBase: 20, company: 20, skills: 20, sector: 15, sectorRelated: 8, role: 10, location: 5, remote: 3, reachability: 5 };

const REACHABILITY: Record<string, number> = { high: 5, medium: 3, low: 1 };

// Two keys count as the same when equal, or almost equal (typos, "iit delhi" vs "iit dehli").
export function sameKey(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return diceSimilarity(a, b) >= 0.9;
}

// Share of letter pairs two strings have in common (0 to 1).
function diceSimilarity(a: string, b: string): number {
  const pairs = (s: string) => {
    const list: string[] = [];
    for (let i = 0; i < s.length - 1; i++) list.push(s.slice(i, i + 2));
    return list;
  };
  const pa = pairs(a);
  const pb = pairs(b);
  if (pa.length === 0 || pb.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const p of pa) counts.set(p, (counts.get(p) ?? 0) + 1);
  let shared = 0;
  for (const p of pb) {
    const n = counts.get(p) ?? 0;
    if (n > 0) {
      shared++;
      counts.set(p, n - 1);
    }
  }
  return (2 * shared) / (pa.length + pb.length);
}

// A degree usually takes 4 years, so one known year is enough to guess the other.
function yearRange(start: number | null, end: number | null): [number, number] | null {
  if (start && end) return [start, end];
  if (start) return [start, start + 4];
  if (end) return [end - 4, end];
  return null;
}

function yearsOverlap(
  a: { startYear: number | null; endYear: number | null },
  b: { startYear: number | null; endYear: number | null },
): boolean {
  const ra = yearRange(a.startYear, a.endYear);
  const rb = yearRange(b.startYear, b.endYear);
  return !!ra && !!rb && ra[0] <= rb[1] && rb[0] <= ra[1];
}

function shorter(a: string, b: string): string {
  return a.length <= b.length ? a : b;
}

const ACRONYMS = new Set(["iit", "iiit", "nit", "iim", "bits", "ggsipu", "ipu", "dtu", "nsut", "iisc", "mit"]);

// "iit delhi" -> "IIT Delhi": the normalised key, written the way people say it.
function prettyKey(key: string): string {
  return key
    .split(" ")
    .map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

// The shortest of the two written names and the short form, e.g. "IIT Delhi".
function collegeName(userName: string, founderName: string, key: string): string {
  return [userName, founderName, prettyKey(key)].sort((a, b) => a.length - b.length)[0];
}

export function scoreFounder(user: UserFacts, founder: FounderCandidate): ScoreResult {
  const breakdown: Breakdown = { college: 0, company: 0, skills: 0, sector: 0, role: 0, location: 0, reachability: 0 };
  const sharedFacts: SharedFact[] = [];
  const source = founder.sourceUrl;

  // Same college (the strongest reason to reply), with a bonus for studying there at the same time.
  for (const edu of founder.education) {
    const college = user.colleges.find((c) => sameKey(c.key, institutionKey(edu.institution)));
    if (!college) continue;
    const overlap = yearsOverlap(college, edu);
    breakdown.college = overlap ? WEIGHTS.college : WEIGHTS.collegeBase;
    sharedFacts.push({
      kind: "college",
      label: collegeName(college.name, edu.institution, college.key),
      detail: overlap ? "same years" : undefined,
      sourceUrl: source,
    });
    break;
  }

  // Same past company.
  for (const exp of founder.experience) {
    const company = user.companies.find((c) => sameKey(c.key, companyKey(exp.company)));
    if (!company) continue;
    breakdown.company = WEIGHTS.company;
    sharedFacts.push({ kind: "company", label: shorter(company.name, exp.company), sourceUrl: source });
    break;
  }

  // Skills to startup fit (computed in fit.ts), plus up to 3 skills found in the startup's text.
  breakdown.skills = Math.min(WEIGHTS.skills, founder.fit.points);
  for (const m of founder.fit.matchedSkills.slice(0, 3)) {
    sharedFacts.push({
      kind: "skill",
      label: m.skill,
      detail: m.term.toLowerCase() === m.skill.toLowerCase() ? undefined : m.term,
    });
  }

  const sector = sectorMatch(user.sectors, founder.startup);
  if (sector) {
    breakdown.sector = sector.kind === "exact" ? WEIGHTS.sector : WEIGHTS.sectorRelated;
    sharedFacts.push({ kind: "sector", label: sectorLabel(sector.sector), detail: sector.kind });
  }

  breakdown.role = rolePoints(user.targetRole, founder.role);

  const startupCity = cityKey(founder.startup.city);
  if (user.city && startupCity === user.city) {
    breakdown.location = WEIGHTS.location;
    sharedFacts.push({ kind: "location", label: cityLabel(startupCity) });
  } else if (user.remoteOk) {
    breakdown.location = WEIGHTS.remote;
  }

  breakdown.reachability = founder.emailConfidence ? (REACHABILITY[founder.emailConfidence] ?? 0) : 0;

  const score = Math.min(100, Object.values(breakdown).reduce((sum, n) => sum + n, 0));
  return { score, breakdown, sharedFacts };
}

export function matchLabel(score: number): MatchLabel {
  if (score >= 70) return "Strong";
  if (score >= 40) return "Good";
  return "Weak";
}
