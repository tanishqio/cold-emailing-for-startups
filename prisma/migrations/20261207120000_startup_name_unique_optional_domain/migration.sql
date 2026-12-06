-- AlterTable
ALTER TABLE "Startup" ALTER COLUMN "domain" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Startup_name_key" ON "Startup"("name");

