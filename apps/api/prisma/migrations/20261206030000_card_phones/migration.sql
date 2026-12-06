-- Add a list of verified phones shown on the business card.
ALTER TABLE "BusinessCard" ADD COLUMN "phones" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Backfill the existing single phone into the new list.
UPDATE "BusinessCard"
SET "phones" = ARRAY["phone"]
WHERE "phone" IS NOT NULL AND cardinality("phones") = 0;
