-- Rollback 016: Drop set_user_gender_category RPC

BEGIN;

DROP FUNCTION IF EXISTS public.set_user_gender_category(uuid, text);

COMMIT;
