-- Bank card details shown as a card-to-card section on the business page.
ALTER TABLE "BusinessCard"
  ADD COLUMN "bankName" TEXT,
  ADD COLUMN "bankCardNumber" TEXT,
  ADD COLUMN "bankCardHolder" TEXT,
  ADD COLUMN "bankSheba" TEXT;
