-- Profile fields for the new CV extraction (grade, bullets, achievements).
-- Additive and idempotent: safe to run more than once, never drops anything.
-- Applied with: npx prisma db execute --file prisma/migrations/20261208100000_profile_cv_fields/migration.sql --schema prisma/schema.prisma
-- (not with prisma migrate, because this database is shared with the engine branch).

-- UserProfile
ALTER TABLE "UserProfile" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3);
ALTER TABLE "UserProfile" ADD COLUMN IF NOT EXISTS "cvText" TEXT;

-- UserEducation
ALTER TABLE "UserEducation" ADD COLUMN IF NOT EXISTS "grade" TEXT;
ALTER TABLE "UserEducation" ADD COLUMN IF NOT EXISTS "gradeValue" DOUBLE PRECISION;
ALTER TABLE "UserEducation" ADD COLUMN IF NOT EXISTS "gradeScale" DOUBLE PRECISION;

-- UserExperience
ALTER TABLE "UserExperience" ADD COLUMN IF NOT EXISTS "bullets" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "UserExperience" ADD COLUMN IF NOT EXISTS "bulletSummaries" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "UserExperience" ADD COLUMN IF NOT EXISTS "location" TEXT;
ALTER TABLE "UserExperience" ADD COLUMN IF NOT EXISTS "employmentType" TEXT;

-- UserAchievement
CREATE TABLE IF NOT EXISTS "UserAchievement" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "UserAchievement_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "UserAchievement_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
