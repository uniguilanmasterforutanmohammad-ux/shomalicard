-- Cleanup after reverting the admin business-form / business-submission
-- features. Removes the objects those migrations created so the database
-- matches the v0.12.0 schema again.
--
-- The single leftover FAILED BUSINESS_SUBMISSION test payment has no invoice
-- and no submission, so it is deleted before the enum value is dropped.
DELETE FROM "Payment" WHERE "purpose" = 'BUSINESS_SUBMISSION';

-- AlterEnum
BEGIN;
CREATE TYPE "PaymentPurpose_new" AS ENUM ('PLAN_UPGRADE', 'PLAN_RENEW', 'BOOST', 'VERIFICATION', 'ASSET_INQUIRY');
ALTER TABLE "Payment" ALTER COLUMN "purpose" TYPE "PaymentPurpose_new" USING ("purpose"::text::"PaymentPurpose_new");
ALTER TABLE "Invoice" ALTER COLUMN "purpose" TYPE "PaymentPurpose_new" USING ("purpose"::text::"PaymentPurpose_new");
ALTER TYPE "PaymentPurpose" RENAME TO "PaymentPurpose_old";
ALTER TYPE "PaymentPurpose_new" RENAME TO "PaymentPurpose";
DROP TYPE "public"."PaymentPurpose_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "BusinessCardPhone" DROP CONSTRAINT "BusinessCardPhone_businessId_fkey";

-- DropForeignKey
ALTER TABLE "BusinessSubmission" DROP CONSTRAINT "BusinessSubmission_businessId_fkey";

-- DropForeignKey
ALTER TABLE "BusinessSubmission" DROP CONSTRAINT "BusinessSubmission_userId_fkey";

-- DropForeignKey
ALTER TABLE "BusinessSubmissionInquiry" DROP CONSTRAINT "BusinessSubmissionInquiry_inquiryServiceId_fkey";

-- DropForeignKey
ALTER TABLE "BusinessSubmissionInquiry" DROP CONSTRAINT "BusinessSubmissionInquiry_submissionId_fkey";

-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_businessSubmissionId_fkey";

-- DropIndex
DROP INDEX "Payment_businessSubmissionId_key";

-- AlterTable
ALTER TABLE "Payment" DROP COLUMN "businessSubmissionId";

-- DropTable
DROP TABLE "BusinessCardPhone";

-- DropTable
DROP TABLE "BusinessSubmission";

-- DropTable
DROP TABLE "BusinessSubmissionInquiry";

-- DropEnum
DROP TYPE "BusinessSubmissionStatus";
