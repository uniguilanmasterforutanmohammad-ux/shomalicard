-- BUSINESS: maximum number of businesses an owner may create under the plan.
-- CONTACT_INFO: whether phone / website / social / biolink links are shown publicly.
ALTER TYPE "FeatureKey" ADD VALUE 'BUSINESS';
ALTER TYPE "FeatureKey" ADD VALUE 'CONTACT_INFO';
