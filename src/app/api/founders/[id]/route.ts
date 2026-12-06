import { getFounder } from "@/lib/startups/getFounder";

// GET /api/founders/:id — the founder profile with startup, background and primary email.
export async function GET(_request: Request, ctx: RouteContext<"/api/founders/[id]">) {
  const { id } = await ctx.params;
  try {
    const founder = await getFounder(id);
    if (!founder) return Response.json({ error: "Founder not found." }, { status: 404 });
    return Response.json({ founder });
  } catch (error) {
    console.error("Loading founder failed:", error);
    return Response.json({ error: "Could not load this founder." }, { status: 500 });
  }
}
