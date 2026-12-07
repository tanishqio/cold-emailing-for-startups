import { connection } from "next/server";
import { getDemoUser } from "@/lib/demoUser";
import { listOutreach } from "@/lib/outreach/outreach";

// GET /api/outreach - every outreach card with its event timeline, plus the tracker counters.
export async function GET() {
  await connection();
  try {
    const user = await getDemoUser();
    return Response.json(await listOutreach(user.id));
  } catch (error) {
    console.error("Loading outreach failed:", error);
    return Response.json({ error: "Could not load the tracker." }, { status: 500 });
  }
}
