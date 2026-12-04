-- Zohal expects `gender` as a boolean, so map the readable male/female choice
-- to true/false at the provider boundary without changing the UI labels.
UPDATE "InquiryService"
SET "fields" = '[{"key":"national_code","label":"کد ملی","type":"nationalId","required":true},{"key":"birth_date","label":"تاریخ تولد","type":"date","required":true},{"key":"gender","label":"جنسیت","type":"select","required":true,"options":[{"value":"male","label":"مرد","providerValue":true},{"value":"female","label":"زن","providerValue":false}]}]'::jsonb,
    "updatedAt" = NOW()
WHERE "provider" = 'ZOHAL'
  AND "code" = '/api/v0/services/inquiry/national_identity_inquiry';
