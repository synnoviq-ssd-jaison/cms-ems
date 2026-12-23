-- Rollback for Migration 011: Drop client, lead, and project archive RPCs
-- Dependency note: Execute after rolling back 012-017 and before rolling back 010/008.
-- Preserves all underlying tables, columns, and business data. No CASCADE used.

BEGIN;

DROP FUNCTION IF EXISTS public.archive_client(uuid);
DROP FUNCTION IF EXISTS public.archive_lead(uuid);
DROP FUNCTION IF EXISTS public.archive_project(uuid);

COMMIT;
