-- Gender is collected as an explicit male/female choice instead of a checkbox.
UPDATE "InquiryService"
SET "fields" = '[{"key":"national_code","label":"کد ملی","type":"nationalId","required":true},{"key":"birth_date","label":"تاریخ تولد","type":"date","required":true},{"key":"gender","label":"جنسیت","type":"select","required":true,"options":[{"value":"male","label":"مرد"},{"value":"female","label":"زن"}]}]'::jsonb,
    "updatedAt" = NOW()
WHERE "provider" = 'ZOHAL'
  AND "code" = '/api/v0/services/inquiry/national_identity_inquiry';
