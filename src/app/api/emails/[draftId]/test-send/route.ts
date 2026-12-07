import { z } from "zod";
import { getDemoUser } from "@/lib/demoUser";
import { getDraft, markDraftTestSent } from "@/lib/emails/drafts";
import { isSmtpConfigured, sendTest } from "@/lib/emails/sendTest";
import { recordSend } from "@/lib/outreach/outreach";
import { DRAFT_KIND_LABELS, isDraftKind } from "@/lib/outreach/status";
import { demoBlocked } from "@/lib/demoMode";

const bodySchema = z.object({ method: z.enum(["smtp", "eml", "mailto"]) });

// POST /api/emails/:draftId/test-send - { method }
//   smtp:   send the draft to TEST_RECIPIENT (never the founder)
//   eml / mailto: the page already downloaded the .eml or opened the mail app; just record it
// Then the draft becomes test_sent and the tracker gets the follow-up date.
export async function POST(request: Request, ctx: RouteContext<"/api/emails/[draftId]/test-send">) {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  const { draftId } = await ctx.params;
  let method: "smtp" | "eml" | "mailto";
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Unknown send method." }, { status: 400 });
    method = parsed.data.method;
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  const user = await getDemoUser();
  const draft = await getDraft(user.id, draftId);
  if (!draft || !isDraftKind(draft.kind)) return Response.json({ error: "Draft not found." }, { status: 404 });

  let note: string;
  if (method === "smtp") {
    if (!isSmtpConfigured()) {
      return Response.json({ error: "SMTP is not configured.", smtpConfigured: false }, { status: 409 });
    }
    try {
      await sendTest({ founderName: draft.founder.name, subject: draft.subject, body: draft.body });
    } catch (error) {
      console.error("Test send failed:", error);
      return Response.json({ error: "The SMTP server refused the test email. Check SMTP_* in .env." }, { status: 502 });
    }
    note = `${DRAFT_KIND_LABELS[draft.kind]} sent as a test to your own inbox`;
  } else {
    note = `${DRAFT_KIND_LABELS[draft.kind]} test via ${method === "eml" ? "downloaded .eml" : "your mail app"}`;
  }

  const [updated, outreach] = await Promise.all([
    markDraftTestSent(draft.id),
    recordSend(user.id, draft.founderId, draft.kind, "test_sent", note),
  ]);
  return Response.json({ draft: updated, nextFollowUpAt: outreach.nextFollowUpAt?.toISOString() ?? null });
}
