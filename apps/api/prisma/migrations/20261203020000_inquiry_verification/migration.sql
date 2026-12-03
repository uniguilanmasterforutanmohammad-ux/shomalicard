-- CreateEnum
CREATE TYPE "InquiryProvider" AS ENUM ('API_IR', 'ZOHAL');

-- CreateEnum
CREATE TYPE "VerificationType" AS ENUM ('WHITE_TICK', 'BLUE_TICK');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('DRAFT', 'AWAITING_PAYMENT', 'PAID', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "VerificationStepStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'SKIPPED');

-- AlterEnum
ALTER TYPE "PaymentPurpose" ADD VALUE 'VERIFICATION';

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "verificationRequestId" UUID;

-- CreateTable
CREATE TABLE "InquiryService" (
    "id" UUID NOT NULL,
    "provider" "InquiryProvider" NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "fields" JSONB NOT NULL DEFAULT '[]',
    "priceToman" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "productCode" TEXT,
    "syncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InquiryService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationConfig" (
    "id" UUID NOT NULL,
    "type" "VerificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VerificationConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationConfigStep" (
    "id" UUID NOT NULL,
    "configId" UUID NOT NULL,
    "inquiryServiceId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VerificationConfigStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationRequest" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "VerificationType" NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'DRAFT',
    "totalToman" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VerificationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationRequestStep" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "inquiryServiceId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "VerificationStepStatus" NOT NULL DEFAULT 'PENDING',
    "input" JSONB,
    "result" JSONB,
    "error" TEXT,
    "priceToman" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "VerificationRequestStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquiryResult" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "inquiryServiceId" UUID NOT NULL,
    "requestStepId" UUID,
    "provider" "InquiryProvider" NOT NULL,
    "code" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "result" JSONB,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InquiryResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InquiryService_isActive_sortOrder_idx" ON "InquiryService"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "InquiryService_provider_code_key" ON "InquiryService"("provider", "code");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationConfig_type_key" ON "VerificationConfig"("type");

-- CreateIndex
CREATE INDEX "VerificationConfigStep_configId_sortOrder_idx" ON "VerificationConfigStep"("configId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationConfigStep_configId_inquiryServiceId_key" ON "VerificationConfigStep"("configId", "inquiryServiceId");

-- CreateIndex
CREATE INDEX "VerificationRequest_userId_createdAt_idx" ON "VerificationRequest"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "VerificationRequest_status_idx" ON "VerificationRequest"("status");

-- CreateIndex
CREATE INDEX "VerificationRequestStep_requestId_idx" ON "VerificationRequestStep"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationRequestStep_requestId_sortOrder_key" ON "VerificationRequestStep"("requestId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "InquiryResult_requestStepId_key" ON "InquiryResult"("requestStepId");

-- CreateIndex
CREATE INDEX "InquiryResult_userId_createdAt_idx" ON "InquiryResult"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_verificationRequestId_key" ON "Payment"("verificationRequestId");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_verificationRequestId_fkey" FOREIGN KEY ("verificationRequestId") REFERENCES "VerificationRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationConfigStep" ADD CONSTRAINT "VerificationConfigStep_configId_fkey" FOREIGN KEY ("configId") REFERENCES "VerificationConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationConfigStep" ADD CONSTRAINT "VerificationConfigStep_inquiryServiceId_fkey" FOREIGN KEY ("inquiryServiceId") REFERENCES "InquiryService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRequestStep" ADD CONSTRAINT "VerificationRequestStep_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "VerificationRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRequestStep" ADD CONSTRAINT "VerificationRequestStep_inquiryServiceId_fkey" FOREIGN KEY ("inquiryServiceId") REFERENCES "InquiryService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryResult" ADD CONSTRAINT "InquiryResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryResult" ADD CONSTRAINT "InquiryResult_inquiryServiceId_fkey" FOREIGN KEY ("inquiryServiceId") REFERENCES "InquiryService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryResult" ADD CONSTRAINT "InquiryResult_requestStepId_fkey" FOREIGN KEY ("requestStepId") REFERENCES "VerificationRequestStep"("id") ON DELETE SET NULL ON UPDATE CASCADE;
