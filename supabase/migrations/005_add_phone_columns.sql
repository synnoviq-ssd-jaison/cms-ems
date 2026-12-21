-- Proposed Migration 005: Add optional E.164 phone columns (DO NOT APPLY WITHOUT APPROVAL)
-- Note: Existing schema (001_initial_schema.sql / prod_schema_snapshot.sql) has no phone columns.
-- This migration is prepared ONLY for review and is NOT executed against test or production.

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS phone text;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS phone text;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS phone text;

-- Enforce E.164 format (+ followed by 7 to 15 digits starting with non-zero) when populated.
ALTER TABLE public.clients
  ADD CONSTRAINT clients_phone_e164_check
  CHECK (phone IS NULL OR phone ~ '^\+[1-9][0-9]{6,14}$');

ALTER TABLE public.leads
  ADD CONSTRAINT leads_phone_e164_check
  CHECK (phone IS NULL OR phone ~ '^\+[1-9][0-9]{6,14}$');

ALTER TABLE public.users
  ADD CONSTRAINT users_phone_e164_check
  CHECK (phone IS NULL OR phone ~ '^\+[1-9][0-9]{6,14}$');
