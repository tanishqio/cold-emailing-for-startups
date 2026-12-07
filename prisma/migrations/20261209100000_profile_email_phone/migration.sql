-- Email and phone from the CV header, shown and edited in About you.
-- Additive and idempotent: never drops anything.
ALTER TABLE "UserProfile" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "UserProfile" ADD COLUMN IF NOT EXISTS "phone" TEXT;
