import { db } from "@/lib/db";
import { findGrade } from "@/lib/cv/extract/grade";
import { companyKey, institutionKey } from "@/lib/normalize";
import type { ConfirmedProfile } from "@/lib/profile/schema";

// Saves the whole profile in one transaction: upserts UserProfile and replaces its education,
// experience and achievement rows, so a failed save never leaves half a profile behind.
// finalize: the user pressed "Finalize profile"; verifiedAt is set and matching may use it.
export async function saveProfile(userId: string, input: ConfirmedProfile, options: { finalize?: boolean } = {}) {
  const { education, experience, achievements, ...fields } = input;
  const stamp = { confirmedAt: new Date(), ...(options.finalize ? { verifiedAt: new Date() } : {}) };

  return db.$transaction(async (tx) => {
    const profile = await tx.userProfile.upsert({
      where: { userId },
      create: { userId, ...fields, ...stamp },
      update: { ...fields, ...stamp },
    });

    await tx.userEducation.deleteMany({ where: { profileId: profile.id } });
    await tx.userEducation.createMany({
      data: education.map((item) => {
        // The grade stays exactly as typed; its number and scale are read from it.
        const parsed = item.grade ? findGrade(item.grade) : null;
        return {
          ...item,
          gradeValue: parsed?.gradeValue ?? null,
          gradeScale: parsed?.gradeScale ?? null,
          profileId: profile.id,
          institutionKey: institutionKey(item.institution),
        };
      }),
    });

    await tx.userExperience.deleteMany({ where: { profileId: profile.id } });
    await tx.userExperience.createMany({
      data: experience.map((item) => ({
        ...item,
        // One summary per bullet, in the same order.
        bulletSummaries: item.bullets.map((_, i) => item.bulletSummaries[i] ?? ""),
        profileId: profile.id,
        companyKey: companyKey(item.company),
      })),
    });

    await tx.userAchievement.deleteMany({ where: { profileId: profile.id } });
    await tx.userAchievement.createMany({
      data: achievements.map((item, order) => ({ ...item, order, profileId: profile.id })),
    });

    return profile.id;
  });
}
