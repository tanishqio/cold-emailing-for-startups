import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { ParsedCv } from "@/lib/cv/extract";
import { companyKey, institutionKey } from "@/lib/normalize";

// Saves a freshly extracted CV as the user's (unverified) profile, in one transaction.
// Only the CV fields are replaced: the answers to the quick questions (role, sectors, city,
// stage) are kept, so uploading a new CV does not ask them again.
export async function saveExtractedProfile(
  userId: string,
  cv: ParsedCv,
  upload: { fileName: string; text: string; links: string[]; durationMs: number; model: string },
): Promise<string> {
  const cvFields = {
    fullName: cv.fullName,
    headline: cv.headline,
    location: cv.location,
    linkedinUrl: cv.linkedinUrl,
    githubUrl: cv.githubUrl,
    portfolioUrl: cv.portfolioUrl,
    email: cv.emails[0] ?? null,
    phone: cv.phones[0] ?? null,
    skills: cv.skills,
    interests: [], // not extracted any more
    cvText: upload.text,
    verifiedAt: null,
    confirmedAt: new Date(),
  };

  return db.$transaction(async (tx) => {
    await tx.cvUpload.create({
      data: {
        userId,
        fileName: upload.fileName,
        rawText: upload.text,
        links: upload.links,
        regexFacts: { emails: cv.emails, phones: cv.phones, linkedinUrl: cv.linkedinUrl, githubUrl: cv.githubUrl, portfolioUrl: cv.portfolioUrl },
        llmFacts: cv as unknown as Prisma.InputJsonValue,
        llmStatus: "ok",
        llmModel: upload.model,
        durationMs: upload.durationMs,
      },
    });

    const profile = await tx.userProfile.upsert({
      where: { userId },
      create: { userId, ...cvFields, sectors: [] },
      update: cvFields,
    });

    await tx.userEducation.deleteMany({ where: { profileId: profile.id } });
    await tx.userEducation.createMany({
      data: cv.education.map((e) => ({ ...e, profileId: profile.id, institutionKey: institutionKey(e.institution) })),
    });

    await tx.userExperience.deleteMany({ where: { profileId: profile.id } });
    await tx.userExperience.createMany({
      data: cv.experience.map((e) => ({ ...e, profileId: profile.id, companyKey: companyKey(e.company) })),
    });

    // Matches were ranked from the previous CV; they come back once the new profile is finalized.
    await tx.match.deleteMany({ where: { userId } });

    await tx.userAchievement.deleteMany({ where: { profileId: profile.id } });
    await tx.userAchievement.createMany({
      data: cv.achievements.map((a, order) => ({ ...a, order, profileId: profile.id })),
    });

    return profile.id;
  });
}
