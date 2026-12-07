import { db } from "@/lib/db";
import { getDemoUser } from "@/lib/demoUser";
import { founderSourceLabel } from "@/lib/founderSource";
import { emailBadge, getMatch } from "@/lib/matching/getMatches";
import { getFounder } from "@/lib/startups/getFounder";

// GET /api/people/:founderId - the founder profile, plus this user's match (score breakdown) if ranked.
export async function GET(_request: Request, ctx: RouteContext<"/api/people/[founderId]">) {
  const { founderId } = await ctx.params;
  try {
    const user = await getDemoUser();
    const [founder, match, draftCount] = await Promise.all([
      getFounder(founderId),
      getMatch(user.id, founderId),
      db.emailDraft.count({ where: { userId: user.id, founderId } }),
    ]);
    if (!founder) return Response.json({ error: "Founder not found." }, { status: 404 });
    return Response.json({
      founder,
      source: founderSourceLabel(founder, founder.startup.domain),
      emailBadge: emailBadge(founder.primaryEmail?.confidence),
      match,
      hasDraft: draftCount > 0,
    });
  } catch (error) {
    console.error("Loading founder failed:", error);
    return Response.json({ error: "Could not load this founder." }, { status: 500 });
  }
}
