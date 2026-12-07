import { z } from "zod";
import { getDemoUser } from "@/lib/demoUser";
import { setStatus } from "@/lib/outreach/outreach";
import { OUTREACH_STATUSES } from "@/lib/outreach/status";

const bodySchema = z.object({
  status: z.enum(OUTREACH_STATUSES),
  note: z.string().trim().max(500).optional(),
});

// PATCH /api/outreach/:id - { status, note? } from the tracker's dropdown or "Mark replied".
export async function PATCH(request: Request, ctx: RouteContext<"/api/outreach/[id]">) {
  const { id } = await ctx.params;
  let input: z.infer<typeof bodySchema>;
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Unknown status." }, { status: 400 });
    input = parsed.data;
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  try {
    const user = await getDemoUser();
    const outreach = await setStatus(user.id, id, input.status, input.note);
    if (!outreach) return Response.json({ error: "Not found." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Updating outreach failed:", error);
    return Response.json({ error: "Could not update the status." }, { status: 500 });
  }
}
