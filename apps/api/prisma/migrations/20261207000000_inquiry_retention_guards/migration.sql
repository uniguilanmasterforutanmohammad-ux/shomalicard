-- Preserve inquiry, verification and billing history.
--
-- Payments, invoices and the wallet ledger are already protected by
-- 20261206040000_financial_retention_guards. Inquiry logs, verification
-- requests, subscriptions and verified assets must also survive account
-- removal: accounts with history are deactivated (isActive = false), never
-- hard-deleted. RESTRICT makes a hard delete fail instead of silently
-- cascading the history away.

ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_userId_fkey";
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "VerificationRequest" DROP CONSTRAINT "VerificationRequest_userId_fkey";
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InquiryResult" DROP CONSTRAINT "InquiryResult_userId_fkey";
ALTER TABLE "InquiryResult" ADD CONSTRAINT "InquiryResult_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AssetInquiry" DROP CONSTRAINT "AssetInquiry_userId_fkey";
ALTER TABLE "AssetInquiry" ADD CONSTRAINT "AssetInquiry_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "UserPhone" DROP CONSTRAINT "UserPhone_userId_fkey";
ALTER TABLE "UserPhone" ADD CONSTRAINT "UserPhone_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "UserBankCard" DROP CONSTRAINT "UserBankCard_userId_fkey";
ALTER TABLE "UserBankCard" ADD CONSTRAINT "UserBankCard_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
