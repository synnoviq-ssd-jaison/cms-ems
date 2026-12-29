-- Rollback 020: Drop atomic user profile and role RPCs (DEF-EMS-08)
-- Exact-signature DROP statements without CASCADE.

BEGIN;

DROP FUNCTION IF EXISTS public.create_user_profile_and_role(uuid, text, text, numeric, boolean, text);
DROP FUNCTION IF EXISTS public.update_user_profile_and_role(uuid, text, text, numeric, boolean, boolean, text, boolean, text);

COMMIT;
