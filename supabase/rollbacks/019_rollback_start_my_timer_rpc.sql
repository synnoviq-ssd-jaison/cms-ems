-- Rollback 019: Drop start_my_timer RPC

BEGIN;

DROP FUNCTION IF EXISTS public.start_my_timer(uuid, boolean, text);

COMMIT;
