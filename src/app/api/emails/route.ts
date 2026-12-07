import { connection } from "next/server";
import { getDemoUser } from "@/lib/demoUser";
import { listDraftFounders } from "@/lib/emails/drafts";
import { isSmtpConfigured } from "@/lib/emails/sendTest";
import { isDemoMode, maskEmail } from "@/lib/startups/maskEmail";

// GET /api/emails - founders with drafts (left list on /emails) and how test sends will work.
export async function GET() {
  await connection();
  try {
    const user = await getDemoUser();
    const recipient = process.env.TEST_RECIPIENT?.trim() || null;
    return Response.json({
      founders: await listDraftFounders(user.id),
      testSend: {
        smtpConfigured: isSmtpConfigured(),
        // The user's own address. Masked in the hosted demo like every other address.
        recipient: recipient ? maskEmail(recipient) : null,
        demoMode: isDemoMode(),
      },
    });
  } catch (error) {
    console.error("Loading drafts failed:", error);
    return Response.json({ error: "Could not load your drafts." }, { status: 500 });
  }
}
