import { z } from "zod";
import { getDemoUser } from "@/lib/demoUser";
import { EmailContextError, loadEmailContext } from "@/lib/emails/context";
import { previousEmail, saveGeneratedDraft } from "@/lib/emails/drafts";
import { EMAIL_FORMATS } from "@/lib/emails/formats";
import { generateEmail } from "@/lib/emails/generate";
import { DRAFT_KINDS } from "@/lib/outreach/status";
import { aiBlocked } from "@/lib/demoMode";

const bodySchema = z.object({
  founderId: z.string().min(1).max(50),
  kind: z.enum(DRAFT_KINDS),
  // First emails only: which format to write (see lib/emails/formats.ts).
  format: z.enum(EMAIL_FORMATS).optional(),
});

// POST /api/emails/generate - { founderId, kind } → a stream of JSON lines:
//   {"type":"token","text":"..."}   the model's raw output as it writes (the page shows it live)
//   {"type":"done","draft":{...},"problems":[...]}   the checked, saved draft
//   {"type":"error","error":"..."}
export const maxDuration = 300;

export async function POST(request: Request) {
  const blocked = aiBlocked();
  if (blocked) return blocked;
  let input: z.infer<typeof bodySchema>;
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Send a founderId and a kind." }, { status: 400 });
    input = parsed.data;
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  const user = await getDemoUser();
  let ctx;
  try {
    ctx = await loadEmailContext(user.id, input.founderId);
  } catch (error) {
    if (error instanceof EmailContextError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        const previous = await previousEmail(user.id, input.founderId, input.kind);
        const email = await generateEmail(ctx, input.kind, previous, (text) => send({ type: "token", text }), input.format);
        const draft = await saveGeneratedDraft(user.id, input.founderId, input.kind, email);
        send({ type: "done", draft, problems: email.problems });
      } catch (error) {
        console.error("Generating email failed:", error);
        send({ type: "error", error: "Could not write this email. Please try again." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
