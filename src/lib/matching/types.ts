import type { SectorKey } from "@/lib/profile/schema";

export type TargetRole = "sde" | "ai_ml" | "product" | "data" | "other";

// The user's side, built once per run from UserProfile (see userFacts.ts).
export type UserFacts = {
  colleges: { name: string; key: string; startYear: number | null; endYear: number | null }[];
  companies: { name: string; key: string }[];
  skills: string[];
  interests: string[];
  sectors: SectorKey[];
  targetRole: TargetRole | null;
  city: string | null; // a city key from places.ts, e.g. "delhi ncr"
  remoteOk: boolean;
};

// Skills to startup fit, worked out per startup before scoring (see fit.ts).
export type FitResult = {
  points: number; // 0-20
  mode: "embeddings" | "keywords" | "no_text";
  // User skills found in the startup's text. term is the word actually found (a synonym or the skill itself).
  matchedSkills: { skill: string; term: string }[];
};

// The founder's side, read from the database.
export type FounderCandidate = {
  id: string;
  name: string;
  role: string;
  sourceUrl: string | null;
  education: { institution: string; startYear: number | null; endYear: number | null }[];
  experience: { company: string }[];
  startup: { id: string; name: string; sector: string | null; city: string | null; description: string | null };
  emailConfidence: string | null; // high | medium | low, from the primary EmailCandidate
  likely: boolean; // Founder.confidence = likely: only one source names this person
  fit: FitResult;
};

export type SharedFactKind = "college" | "company" | "skill" | "sector" | "role" | "location";

// One thing the user and the founder (or their startup) have in common. Every chip, reason and email
// may only use facts from this list.
export type SharedFact = {
  kind: SharedFactKind;
  label: string; // what the chip shows, e.g. "IIT Delhi"
  detail?: string; // e.g. "same years", the matched word for a skill, the founder's role
  sourceUrl?: string | null; // where the founder's side of the fact came from
};

export type Breakdown = {
  college: number; // 0-25 (20 + 5 if the years overlap)
  company: number; // 0-20
  skills: number; // 0-20
  sector: number; // 0-15
  role: number; // 0-10
  location: number; // 0-5
  reachability: number; // 0-5
};

export type ScoreResult = { score: number; breakdown: Breakdown; sharedFacts: SharedFact[] };

export type MatchLabel = "Strong" | "Good" | "Weak";

// What is stored in Match.breakdown (JSON).
export type StoredBreakdown = {
  points: Breakdown;
  sharedFacts: SharedFact[];
  fitMode: FitResult["mode"];
};
