-- Allow multiple payments per verification request (initial + paid retries).
DROP INDEX IF EXISTS "Payment_verificationRequestId_key";
CREATE INDEX "Payment_verificationRequestId_idx" ON "Payment"("verificationRequestId");

-- Distinguish technical failures (retry free) from rejected data (pay again).
CREATE TYPE "VerificationStepFailureKind" AS ENUM ('TECHNICAL', 'REJECTED');
ALTER TABLE "VerificationRequestStep" ADD COLUMN "failureKind" "VerificationStepFailureKind";
