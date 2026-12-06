import { db } from "@/lib/db";

// Single-user demo: there is no login, so every request acts as this one user.
const DEMO_USER_EMAIL = "demo@proofr.local";

export async function getDemoUser() {
  return db.user.upsert({
    where: { email: DEMO_USER_EMAIL },
    update: {},
    create: { email: DEMO_USER_EMAIL, name: "Demo user" },
  });
}
