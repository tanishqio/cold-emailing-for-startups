import { z } from "zod";
import { db } from "@/lib/db";
import { getDemoUser } from "@/lib/demoUser";
import { planSends } from "@/lib/outreach/outreach";

const bodySchema = z.object({
  plans: z
    .array(z.object({ founderId: z.string().min(1).max(50), at: z.iso.datetime() }))
    .min(1)
    .max(500),
});

// POST /api/outreach/schedule - { plans: [{ founderId, at }] } from the schedule step on /emails.
// Saves a planned send time per founder (shown on the Tracker). Nothing is emailed.
export async function POST(request: Request) {
  let input: z.infer<typeof bodySchema>;
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Send plans with a founderId and an ISO time each." }, { status: 400 });
    input = parsed.data;
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  try {
    const user = await getDemoUser();
    // Only founders this user has a draft for.
    const ids = [...new Set(input.plans.map((p) => p.founderId))];
    const drafted = await db.emailDraft.findMany({ where: { userId: user.id, founderId: { in: ids } }, select: { founderId: true }, distinct: ["founderId"] });
    const allowed = new Set(drafted.map((d) => d.founderId));
    const plans = input.plans.filter((p) => allowed.has(p.founderId)).map((p) => ({ founderId: p.founderId, at: new Date(p.at) }));
    if (plans.length === 0) return Response.json({ error: "None of these founders has a draft yet." }, { status: 400 });
    return Response.json({ planned: await planSends(user.id, plans) });
  } catch (error) {
    console.error("Planning sends failed:", error);
    return Response.json({ error: "Could not save the schedule." }, { status: 500 });
  }
}
