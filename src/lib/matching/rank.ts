import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { computeFits } from "@/lib/matching/fit";
import { smoothReason, templateReason } from "@/lib/matching/reason";
import { scoreFounder } from "@/lib/matching/score";
import type { FounderCandidate, ScoreResult, StoredBreakdown, UserFacts } from "@/lib/matching/types";
import { buildUserFacts } from "@/lib/matching/userFacts";
import { getProfile } from "@/lib/profile/getProfile";

// The ranking run: filter → score every founder → sort → diversity → reasons → save to Match.

export const TOP_N = 20;
const MAX_PER_STARTUP_IN_TOP = 2;
const EMAIL_RANK: Record<string, number> = { high: 3, medium: 2, low: 1 };

export class NoProfileError extends Error {}

type Ranked = { founder: FounderCandidate; result: ScoreResult };

async function loadCandidates(user: UserFacts) {
  const startups = await db.startup.findMany({
    where: {
      founders: { some: {} },
      // Companies the engine found outside India are not part of this tool.
      OR: [{ engineNote: null }, { NOT: { engineNote: { contains: "not_india" } } }],
    },
    select: {
      id: true,
      name: true,
      sector: true,
      city: true,
      description: true,
      founders: {
        select: {
          id: true,
          name: true,
          role: true,
          bio: true,
          sourceUrls: true,
          confidence: true,
          education: { select: { institution: true, startYear: true, endYear: true } },
          experience: { select: { company: true } },
          emails: { where: { isPrimary: true }, select: { confidence: true }, take: 1 },
        },
      },
    },
  });

  const { fits, mode } = await computeFits(
    user,
    startups.map((s) => ({
      id: s.id,
      name: s.name,
      sector: s.sector,
      description: s.description,
      bios: s.founders.map((f) => f.bio).filter((b): b is string => !!b),
    })),
  );

  const candidates: FounderCandidate[] = startups.flatMap((s) =>
    s.founders
      .filter((f) => f.name.trim())
      .map((f) => ({
        id: f.id,
        name: f.name,
        role: f.role,
        sourceUrl: f.sourceUrls.find((u) => u.startsWith("http")) ?? null,
        education: f.education,
        experience: f.experience,
        startup: { id: s.id, name: s.name, sector: s.sector, city: s.city, description: s.description },
        emailConfidence: f.emails[0]?.confidence ?? null,
        likely: f.confidence === "likely",
        fit: fits.get(s.id)!,
      })),
  );
  return { candidates, fitMode: mode };
}

// Sort by score, then confirmed founders before likely ones (one source only), then email
// confidence, then number of shared facts. Likely founders also carry a "Likely" badge.
function compare(a: Ranked, b: Ranked): number {
  return (
    b.result.score - a.result.score ||
    Number(a.founder.likely) - Number(b.founder.likely) ||
    (EMAIL_RANK[b.founder.emailConfidence ?? ""] ?? 0) - (EMAIL_RANK[a.founder.emailConfidence ?? ""] ?? 0) ||
    b.result.sharedFacts.length - a.result.sharedFacts.length
  );
}

// At most 2 founders per startup in the top 20, so one company cannot fill the list.
// Founders pushed out of the top keep their order right after it.
export function applyDiversity(sorted: Ranked[]): Ranked[] {
  const top: Ranked[] = [];
  const rest: Ranked[] = [];
  const perStartup = new Map<string, number>();
  for (const item of sorted) {
    const count = perStartup.get(item.founder.startup.id) ?? 0;
    if (top.length < TOP_N && count < MAX_PER_STARTUP_IN_TOP) {
      top.push(item);
      perStartup.set(item.founder.startup.id, count + 1);
    } else {
      rest.push(item);
    }
  }
  return [...top, ...rest];
}

export async function rankFounders(userId: string) {
  const profile = await getProfile(userId);
  if (!profile) throw new NoProfileError("Upload your CV first.");
  // Only a profile the user checked and finalized is used for ranking.
  if (!profile.verifiedAt) throw new NoProfileError("Finalize your profile first.");
  const user = buildUserFacts(profile);

  const { candidates, fitMode } = await loadCandidates(user);
  const sorted = candidates.map((founder) => ({ founder, result: scoreFounder(user, founder) })).sort(compare);
  return { user, fitMode, ranked: applyDiversity(sorted) };
}

// Runs the ranking and replaces this user's old matches. Reasons are templates here;
// smoothTopReasons can reword the top 20 afterwards.
export async function runMatching(userId: string) {
  const started = Date.now();
  const { fitMode, ranked } = await rankFounders(userId);

  const rows = ranked.map(({ founder, result }, index) => {
    const breakdown: StoredBreakdown = { points: result.breakdown, sharedFacts: result.sharedFacts, fitMode };
    return {
      userId,
      founderId: founder.id,
      score: result.score,
      breakdown: breakdown as unknown as Prisma.InputJsonValue,
      reason: templateReason({
        founderName: founder.name,
        founderRole: founder.role,
        startupName: founder.startup.name,
        sharedFacts: result.sharedFacts,
      }),
      rank: index + 1,
    };
  });

  await db.$transaction([db.match.deleteMany({ where: { userId } }), db.match.createMany({ data: rows })]);

  const durationMs = Date.now() - started;
  console.log(`[matching] ranked ${rows.length} founders in ${durationMs} ms (fit: ${fitMode})`);
  return { count: rows.length, fitMode, durationMs };
}

// Rewords the top 20 reasons with the local model (grounding-checked), one at a time.
export async function smoothTopReasons(userId: string) {
  const profile = await getProfile(userId);
  if (!profile) return;
  const user = buildUserFacts(profile);

  const top = await db.match.findMany({
    where: { userId, rank: { lte: TOP_N } },
    include: { founder: { select: { name: true, role: true, startup: { select: { name: true } } } } },
  });

  let smoothed = 0;
  for (const match of top) {
    const stored = match.breakdown as unknown as StoredBreakdown;
    const result = await smoothReason(
      {
        founderName: match.founder.name,
        founderRole: match.founder.role,
        startupName: match.founder.startup.name,
        sharedFacts: stored.sharedFacts,
      },
      user,
    );
    if (!result.smoothed) continue;
    // updateMany: if the user re-ranked in the meantime, the old row is gone and nothing happens.
    await db.match.updateMany({ where: { id: match.id, reason: match.reason }, data: { reason: result.reason } });
    smoothed++;
  }
  console.log(`[matching] reworded ${smoothed} of ${top.length} top reasons with the local model`);
}
