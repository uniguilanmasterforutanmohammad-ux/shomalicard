-- Add moderation states for business publishing.
ALTER TYPE "BusinessStatus" ADD VALUE IF NOT EXISTS 'PENDING_REVIEW';
ALTER TYPE "BusinessStatus" ADD VALUE IF NOT EXISTS 'REJECTED';

ALTER TABLE "Business" ADD COLUMN "reviewNote" TEXT;
ALTER TABLE "Business" ADD COLUMN "reviewedAt" TIMESTAMP(3);
