import { getDemoUser } from "@/lib/demoUser";
import { getDraft } from "@/lib/emails/drafts";
import { buildEml } from "@/lib/emails/sendTest";

// GET /api/emails/:draftId/eml - the test email as a .eml file addressed to TEST_RECIPIENT (never the founder).
export async function GET(_request: Request, ctx: RouteContext<"/api/emails/[draftId]/eml">) {
  const { draftId } = await ctx.params;
  const user = await getDemoUser();
  const draft = await getDraft(user.id, draftId);
  if (!draft) return Response.json({ error: "Draft not found." }, { status: 404 });

  const eml = await buildEml({ founderName: draft.founder.name, subject: draft.subject, body: draft.body });
  const fileName = `test-${draft.founder.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${draft.kind}.eml`;
  return new Response(new Uint8Array(eml), {
    headers: {
      "Content-Type": "message/rfc822",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
