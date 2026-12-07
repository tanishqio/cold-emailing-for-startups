import { connection } from "next/server";
import { getDemoUser } from "@/lib/demoUser";
import { getProfile } from "@/lib/profile/getProfile";
import { saveProfile } from "@/lib/profile/saveProfile";
import { confirmedProfileSchema } from "@/lib/profile/schema";

// GET /api/profile - the demo user's profile, or null if nothing is saved yet.
export async function GET() {
  // Always read from the database at request time, never prerender at build.
  await connection();
  try {
    const user = await getDemoUser();
    return Response.json({ profile: await getProfile(user.id) });
  } catch (error) {
    console.error("Loading profile failed:", error);
    return Response.json({ error: "Could not load your profile." }, { status: 500 });
  }
}

// POST /api/profile - save the whole profile (a card's Save on /profile).
// With "finalize": true it is also marked verified, which matching requires.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  const parsed = confirmedProfileSchema.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    return Response.json({ error: "Some fields are not valid.", issues }, { status: 400 });
  }
  const finalize = typeof body === "object" && body !== null && (body as { finalize?: unknown }).finalize === true;

  try {
    const user = await getDemoUser();
    await saveProfile(user.id, parsed.data, { finalize });
    return Response.json({ profile: await getProfile(user.id) });
  } catch (error) {
    console.error("Saving profile failed:", error);
    return Response.json({ error: "Could not save your profile. Please try again." }, { status: 500 });
  }
}
