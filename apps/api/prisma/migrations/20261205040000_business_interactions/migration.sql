-- Contact clicks are tracked alongside views so owners can see engagement.
ALTER TYPE "UsageMetric" ADD VALUE IF NOT EXISTS 'CONTACT_CLICK';

CREATE TABLE "BusinessLike" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessLike_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BusinessSave" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessSave_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BusinessLike_userId_businessId_key" ON "BusinessLike"("userId", "businessId");
CREATE INDEX "BusinessLike_businessId_createdAt_idx" ON "BusinessLike"("businessId", "createdAt");
CREATE UNIQUE INDEX "BusinessSave_userId_businessId_key" ON "BusinessSave"("userId", "businessId");
CREATE INDEX "BusinessSave_businessId_createdAt_idx" ON "BusinessSave"("businessId", "createdAt");

ALTER TABLE "BusinessLike" ADD CONSTRAINT "BusinessLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessLike" ADD CONSTRAINT "BusinessLike_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessSave" ADD CONSTRAINT "BusinessSave_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessSave" ADD CONSTRAINT "BusinessSave_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
