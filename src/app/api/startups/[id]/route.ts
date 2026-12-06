import { getStartup } from "@/lib/startups/getStartup";

// GET /api/startups/:id — the startup with its founders.
export async function GET(_request: Request, ctx: RouteContext<"/api/startups/[id]">) {
  const { id } = await ctx.params;
  try {
    const startup = await getStartup(id);
    if (!startup) return Response.json({ error: "Startup not found." }, { status: 404 });
    return Response.json({ startup });
  } catch (error) {
    console.error("Loading startup failed:", error);
    return Response.json({ error: "Could not load this startup." }, { status: 500 });
  }
}
