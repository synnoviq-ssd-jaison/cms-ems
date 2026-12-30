-- Migration 025: Add contact_email and contact_phone to public.leads

BEGIN;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS contact_phone text;

COMMIT;
