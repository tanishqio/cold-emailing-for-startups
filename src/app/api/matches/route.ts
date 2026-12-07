import { after, connection } from "next/server";
import { getDemoUser } from "@/lib/demoUser";
import { listMatches } from "@/lib/matching/getMatches";
import { NoProfileError, runMatching, smoothTopReasons } from "@/lib/matching/rank";
import { db } from "@/lib/db";

// GET /api/matches - the ranked founders for the demo user, plus whether a (verified) profile exists.
export async function GET() {
  await connection();
  try {
    const user = await getDemoUser();
    const [matches, profile, founderCount] = await Promise.all([
      listMatches(user.id),
      db.userProfile.findUnique({ where: { userId: user.id }, select: { verifiedAt: true } }),
      db.founder.count(),
    ]);
    return Response.json({ matches, hasProfile: !!profile, verified: !!profile?.verifiedAt, founderCount });
  } catch (error) {
    console.error("Loading matches failed:", error);
    return Response.json({ error: "Could not load your matches." }, { status: 500 });
  }
}

// POST /api/matches - (re-)rank every founder for the demo user and replace the old matches.
export async function POST() {
  try {
    const user = await getDemoUser();
    const result = await runMatching(user.id);
    // Optional: reword the top 20 reasons with the local model after the response is sent.
    // Off by default: with qwen2.5:3b the rewording was grounded but often read worse than the template.
    if (process.env.MATCH_SMOOTH_REASONS === "true") {
      after(() => smoothTopReasons(user.id).catch((error) => console.warn("Smoothing reasons failed:", error)));
    }
    return Response.json(result);
  } catch (error) {
    if (error instanceof NoProfileError) return Response.json({ error: error.message }, { status: 400 });
    console.error("Matching failed:", error);
    return Response.json({ error: "Could not rank founders. Please try again." }, { status: 500 });
  }
}
