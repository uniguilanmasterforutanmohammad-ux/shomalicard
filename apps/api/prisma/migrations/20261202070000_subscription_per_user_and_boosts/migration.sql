-- CreateEnum
CREATE TYPE "BoostType" AS ENUM ('LADDER', 'TOP_POSITION');

-- Subscriptions belong to the user account, not to individual businesses.
ALTER TABLE "Subscription" ADD COLUMN "userId" UUID;
UPDATE "Subscription" AS s
SET "userId" = b."ownerId"
FROM "Business" AS b
WHERE s."businessId" = b."id";
DELETE FROM "Subscription" WHERE "userId" IS NULL;
ALTER TABLE "Subscription" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_businessId_fkey";
DROP INDEX "Subscription_businessId_status_idx";
ALTER TABLE "Subscription" DROP COLUMN "businessId";
CREATE INDEX "Subscription_userId_status_idx" ON "Subscription"("userId", "status");
ALTER TABLE "Subscription"
  ADD CONSTRAINT "Subscription_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "BusinessBoost" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "type" "BoostType" NOT NULL,
    "cityId" UUID,
    "categoryId" UUID,
    "days" INTEGER NOT NULL DEFAULT 1,
    "priceToman" INTEGER NOT NULL DEFAULT 0,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessBoost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BusinessBoost_businessId_type_endsAt_idx" ON "BusinessBoost"("businessId", "type", "endsAt");
CREATE INDEX "BusinessBoost_type_endsAt_idx" ON "BusinessBoost"("type", "endsAt");

-- AddForeignKey
ALTER TABLE "BusinessBoost" ADD CONSTRAINT "BusinessBoost_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessBoost" ADD CONSTRAINT "BusinessBoost_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BusinessBoost" ADD CONSTRAINT "BusinessBoost_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
