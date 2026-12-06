-- Preserve financial history. Payments, wallets and wallet ledger rows must
-- never be cascade-deleted when a user is removed: accounts with financial
-- history are deactivated (isActive = false), not hard-deleted.

ALTER TABLE "Payment" DROP CONSTRAINT "Payment_userId_fkey";
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Wallet" DROP CONSTRAINT "Wallet_userId_fkey";
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "WalletTransaction" DROP CONSTRAINT "WalletTransaction_userId_fkey";
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "WalletTransaction" DROP CONSTRAINT "WalletTransaction_walletId_fkey";
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_walletId_fkey"
  FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Defense in depth: a wallet balance can never go negative at the DB level.
-- NOT VALID skips a full-table scan of legacy rows while still enforcing the
-- rule for every new insert and update.
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_balanceToman_nonnegative"
  CHECK ("balanceToman" >= 0) NOT VALID;
