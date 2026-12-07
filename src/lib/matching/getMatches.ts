import { db } from "@/lib/db";
import { founderSource, type FounderSource } from "@/lib/founderSource";
import { matchLabel } from "@/lib/matching/score";
import { startupSectors } from "@/lib/matching/sectors";
import type { Breakdown, MatchLabel, SharedFact, StoredBreakdown } from "@/lib/matching/types";
import type { SectorKey } from "@/lib/profile/schema";
import { maskEmail } from "@/lib/startups/maskEmail";

export type EmailBadge = "verified" | "likely" | "none";

// Verified = high confidence (published on the site or accepted by the mail server).
export function emailBadge(confidence: string | null | undefined): EmailBadge {
  if (!confidence) return "none";
  return confidence === "high" ? "verified" : "likely";
}

export type MatchItem = {
  founderId: string;
  name: string;
  role: string;
  source: FounderSource;
  startup: { id: string; name: string; city: string | null; sector: string | null; sectors: SectorKey[] };
  score: number;
  label: MatchLabel;
  rank: number;
  reason: string;
  breakdown: Breakdown;
  sharedFacts: SharedFact[];
  fitMode: StoredBreakdown["fitMode"];
  email: { badge: EmailBadge; address: string | null };
};

const MATCH_INCLUDE = {
  founder: {
    select: {
      id: true,
      name: true,
      role: true,
      sourceUrls: true,
      foundVia: true,
      confidence: true,
      startup: { select: { id: true, name: true, city: true, sector: true, description: true, domain: true } },
      emails: { where: { isPrimary: true }, select: { address: true, confidence: true }, take: 1 },
    },
  },
} as const;

type MatchRow = Awaited<ReturnType<typeof loadRows>>[number];

function loadRows(where: { userId: string; founderId?: string }) {
  return db.match.findMany({ where, orderBy: { rank: "asc" }, include: MATCH_INCLUDE });
}

function toItem(row: MatchRow): MatchItem {
  const stored = row.breakdown as unknown as StoredBreakdown;
  const { founder } = row;
  const email = founder.emails[0];
  return {
    founderId: founder.id,
    name: founder.name,
    role: founder.role,
    source: founderSource(founder, founder.startup.domain),
    startup: {
      id: founder.startup.id,
      name: founder.startup.name,
      city: founder.startup.city,
      sector: founder.startup.sector,
      sectors: startupSectors(founder.startup.sector, founder.startup.description),
    },
    score: row.score,
    label: matchLabel(row.score),
    rank: row.rank,
    reason: row.reason,
    breakdown: stored.points,
    sharedFacts: stored.sharedFacts ?? [],
    fitMode: stored.fitMode,
    email: { badge: emailBadge(email?.confidence), address: email ? maskEmail(email.address) : null },
  };
}

export async function listMatches(userId: string): Promise<MatchItem[]> {
  return (await loadRows({ userId })).map(toItem);
}

export async function getMatch(userId: string, founderId: string): Promise<MatchItem | null> {
  const [row] = await loadRows({ userId, founderId });
  return row ? toItem(row) : null;
}
