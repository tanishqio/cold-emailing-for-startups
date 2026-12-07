-- AlterTable
ALTER TABLE "Founder" ADD COLUMN     "confidence" TEXT,
ADD COLUMN     "foundVia" TEXT;

-- AlterTable
ALTER TABLE "Startup" ADD COLUMN     "companyEmail" TEXT,
ADD COLUMN     "companyEmailSource" TEXT;


-- Backfill: founders the 3A engine found on the company's own pages are confirmed.
-- 3A stored schema.org founders with a role "Founder" or "Founder, <job title>".
UPDATE "Founder" SET "foundVia" = 'schema', "confidence" = 'confirmed' WHERE "foundVia" IS NULL AND ("role" = 'Founder' OR "role" LIKE 'Founder, %');
UPDATE "Founder" SET "foundVia" = 'site', "confidence" = 'confirmed' WHERE "foundVia" IS NULL;
