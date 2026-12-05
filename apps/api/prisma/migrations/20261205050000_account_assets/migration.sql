-- Paid standalone inquiries (Shahkar phone ownership / Zohal bank card) that
-- add verified assets to a user's profile.
ALTER TYPE "PaymentPurpose" ADD VALUE IF NOT EXISTS 'ASSET_INQUIRY';

CREATE TYPE "AssetInquiryKind" AS ENUM ('PHONE', 'BANK_CARD');
CREATE TYPE "AssetInquiryStatus" AS ENUM ('AWAITING_PAYMENT', 'PAID', 'PROCESSING', 'COMPLETED', 'FAILED');

CREATE TABLE "UserPhone" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "phone" TEXT NOT NULL,
    "label" TEXT,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserPhone_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserBankCard" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "cardNumber" TEXT NOT NULL,
    "bankName" TEXT,
    "holderName" TEXT,
    "sheba" TEXT,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserBankCard_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssetInquiry" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "AssetInquiryKind" NOT NULL,
    "status" "AssetInquiryStatus" NOT NULL DEFAULT 'AWAITING_PAYMENT',
    "phone" TEXT,
    "cardNumber" TEXT,
    "priceToman" INTEGER NOT NULL DEFAULT 0,
    "input" JSONB,
    "result" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetInquiry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UserPhone_userId_phone_key" ON "UserPhone"("userId", "phone");
CREATE INDEX "UserPhone_userId_idx" ON "UserPhone"("userId");

CREATE UNIQUE INDEX "UserBankCard_userId_cardNumber_key" ON "UserBankCard"("userId", "cardNumber");
CREATE INDEX "UserBankCard_userId_idx" ON "UserBankCard"("userId");

CREATE INDEX "AssetInquiry_userId_createdAt_idx" ON "AssetInquiry"("userId", "createdAt");
CREATE INDEX "AssetInquiry_status_idx" ON "AssetInquiry"("status");

ALTER TABLE "UserPhone" ADD CONSTRAINT "UserPhone_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserBankCard" ADD CONSTRAINT "UserBankCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssetInquiry" ADD CONSTRAINT "AssetInquiry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Payment" ADD COLUMN "assetInquiryId" UUID;
CREATE UNIQUE INDEX "Payment_assetInquiryId_key" ON "Payment"("assetInquiryId");
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_assetInquiryId_fkey" FOREIGN KEY ("assetInquiryId") REFERENCES "AssetInquiry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
