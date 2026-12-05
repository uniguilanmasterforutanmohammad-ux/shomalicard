-- Configurable retry limit (defaults to 5 retries per verification request).
ALTER TABLE "VerificationConfig" ADD COLUMN "maxRetries" INTEGER NOT NULL DEFAULT 5;
ALTER TABLE "VerificationRequest" ADD COLUMN "maxRetries" INTEGER NOT NULL DEFAULT 5;
ALTER TABLE "VerificationRequest" ADD COLUMN "attemptCount" INTEGER NOT NULL DEFAULT 0;

-- Existing requests that already ran at least once should not get a fresh
-- retry budget.
UPDATE "VerificationRequest"
SET "attemptCount" = 1
WHERE "status" IN ('PAID', 'PROCESSING', 'COMPLETED', 'FAILED');

-- Every inquiry attempt is now logged as its own row so retries keep history.
ALTER TABLE "InquiryResult" ADD COLUMN "failureKind" "VerificationStepFailureKind";
ALTER TABLE "InquiryResult" ADD COLUMN "attempt" INTEGER NOT NULL DEFAULT 1;
DROP INDEX "InquiryResult_requestStepId_key";
CREATE INDEX "InquiryResult_requestStepId_idx" ON "InquiryResult"("requestStepId");
