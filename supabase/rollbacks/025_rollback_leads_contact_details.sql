-- Rollback 025: Remove contact_email and contact_phone from public.leads

BEGIN;

ALTER TABLE public.leads
  DROP COLUMN IF EXISTS contact_email,
  DROP COLUMN IF EXISTS contact_phone;

COMMIT;
