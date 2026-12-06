-- Per-link rules: each link type can be registered by users and/or displayed publicly.
ALTER TABLE "Plan" ADD COLUMN "linkRules" JSONB;
