-- Rollback 022

BEGIN;

ALTER TABLE public.commercial_submissions
  DROP COLUMN IF EXISTS requested_amount,
  DROP COLUMN IF EXISTS submission_type;

COMMIT;
