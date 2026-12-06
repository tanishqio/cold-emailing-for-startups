import { db } from "@/lib/db";
import { companyKey, institutionKey } from "@/lib/normalize";
import type { ConfirmedProfile } from "@/lib/profile/schema";

// Upserts the profile and replaces its education and experience rows in one
// transaction, so a failed save never leaves half a profile behind.
export async function saveProfile(userId: string, input: ConfirmedProfile) {
  const { education, experience, ...fields } = input;

  return db.$transaction(async (tx) => {
    const profile = await tx.userProfile.upsert({
      where: { userId },
      create: { userId, ...fields },
      update: { ...fields, confirmedAt: new Date() },
    });

    await tx.userEducation.deleteMany({ where: { profileId: profile.id } });
    await tx.userEducation.createMany({
      data: education.map((item) => ({
        ...item,
        profileId: profile.id,
        institutionKey: institutionKey(item.institution),
      })),
    });

    await tx.userExperience.deleteMany({ where: { profileId: profile.id } });
    await tx.userExperience.createMany({
      data: experience.map((item) => ({
        ...item,
        profileId: profile.id,
        companyKey: companyKey(item.company),
      })),
    });

    return profile.id;
  });
}
