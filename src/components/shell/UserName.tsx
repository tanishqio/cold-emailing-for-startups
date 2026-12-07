import { connection } from "next/server";
import { db } from "@/lib/db";
import { getDemoUser } from "@/lib/demoUser";

async function loadName(): Promise<string | null> {
  try {
    const user = await getDemoUser();
    const profile = await db.userProfile.findUnique({ where: { userId: user.id }, select: { fullName: true } });
    return profile?.fullName ?? "Guest";
  } catch {
    return null; // database down: show nothing rather than break every page
  }
}

// The user's name in the top bar, read at request time (wrapped in Suspense by the layout).
export async function UserName() {
  await connection();
  const name = await loadName();
  return name ? <span>{name}</span> : null;
}
