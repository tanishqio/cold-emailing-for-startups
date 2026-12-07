import { db } from "@/lib/db";

export async function getProfile(userId: string) {
  return db.userProfile.findUnique({
    where: { userId },
    include: {
      // cuid ids start with a timestamp and counter, so ordering by id keeps the order they were saved in.
      education: { orderBy: { id: "asc" } },
      experience: { orderBy: { id: "asc" } },
      achievements: { orderBy: { order: "asc" } },
    },
  });
}

export type StoredProfile = NonNullable<Awaited<ReturnType<typeof getProfile>>>;
