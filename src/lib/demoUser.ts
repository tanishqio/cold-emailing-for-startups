import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { DEMO_MODE } from "@/lib/demoMode";
import { VISITOR_COOKIE, isVisitorId } from "@/lib/visitor";

// There is no login. Locally every request acts as one demo user. On the hosted demo each browser
// is its own user, keyed by the visitor cookie that proxy.ts sets, so one visitor's CV, email and
// phone are never shown to another.
const DEMO_USER_EMAIL = "demo@proofr.local";

export async function getDemoUser() {
  const email = DEMO_MODE ? await visitorEmail() : DEMO_USER_EMAIL;
  return db.user.upsert({
    where: { email },
    update: {},
    create: { email, name: DEMO_MODE ? "Visitor" : "Demo user" },
  });
}

async function visitorEmail(): Promise<string> {
  const id = (await cookies()).get(VISITOR_COOKIE)?.value;
  if (!id || !isVisitorId(id)) throw new Error("No visitor cookie on this request");
  return `visitor-${id}@proofr.local`;
}
