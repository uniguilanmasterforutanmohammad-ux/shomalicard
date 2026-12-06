-- Where the verified bank card is shown: biolink and/or the business card.
ALTER TABLE "BusinessCard" ADD COLUMN "bankCardInBioLink" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "BusinessCard" ADD COLUMN "bankCardInCard" BOOLEAN NOT NULL DEFAULT false;

-- Existing cards were attached from the biolink section, so keep showing them there.
UPDATE "BusinessCard" SET "bankCardInBioLink" = true WHERE "bankCardNumber" IS NOT NULL;
