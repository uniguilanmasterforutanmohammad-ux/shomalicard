-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "allowedLinkTypes" TEXT[] DEFAULT ARRAY[]::TEXT[];
