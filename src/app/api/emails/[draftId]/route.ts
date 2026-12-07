import { z } from "zod";
import { getDemoUser } from "@/lib/demoUser";
import { updateDraft } from "@/lib/emails/drafts";

const bodySchema = z.object({
  subject: z.string().trim().min(1, "Subject is required.").max(200),
  body: z.string().trim().min(1, "Body is required.").max(5000),
});

// PATCH /api/emails/:draftId - save the user's edits.
export async function PATCH(request: Request, ctx: RouteContext<"/api/emails/[draftId]">) {
  const { draftId } = await ctx.params;
  let input: z.infer<typeof bodySchema>;
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
    input = parsed.data;
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  try {
    const user = await getDemoUser();
    const draft = await updateDraft(user.id, draftId, input);
    if (!draft) return Response.json({ error: "Draft not found." }, { status: 404 });
    return Response.json({ draft });
  } catch (error) {
    console.error("Saving draft failed:", error);
    return Response.json({ error: "Could not save the draft." }, { status: 500 });
  }
}
