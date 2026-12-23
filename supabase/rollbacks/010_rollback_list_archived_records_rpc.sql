-- Rollback for Migration 010: Drop archived records read RPCs
-- Dependency note: Execute after rolling back 011-017 and before rolling back 008/007/005.
-- Preserves all underlying tables, columns, and business data. No CASCADE used.

BEGIN;

DROP FUNCTION IF EXISTS public.list_archived_clients();
DROP FUNCTION IF EXISTS public.list_archived_leads();
DROP FUNCTION IF EXISTS public.list_archived_projects();
DROP FUNCTION IF EXISTS public.list_archived_tasks();

COMMIT;
