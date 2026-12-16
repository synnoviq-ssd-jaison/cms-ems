-- Proposed Migration 004: Add hardened archive_task RPC for authorized task soft-archiving
-- Pending database-owner approval before execution.

BEGIN;

CREATE OR REPLACE FUNCTION public.archive_task(p_task_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rows integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = v_uid
      AND u.is_active = true
  ) THEN
    RAISE EXCEPTION 'Inactive or unknown user.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.tasks
  SET deleted_at = pg_catalog.now()
  WHERE id = p_task_id
    AND deleted_at IS NULL
    AND private.manages_task(p_task_id);

  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Not authorized or task unavailable.'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_task(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_task(uuid) TO authenticated;

COMMIT;
