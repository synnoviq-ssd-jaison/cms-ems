-- Rollback for Migration 004: Remove archive_task RPC
REVOKE EXECUTE ON FUNCTION public.archive_task(uuid) FROM authenticated;
DROP FUNCTION IF EXISTS public.archive_task(uuid);
