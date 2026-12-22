-- Migration 016: Authorized RPC to set employee gender_category for lunch schedule windows

BEGIN;

CREATE OR REPLACE FUNCTION public.set_user_gender_category(
  p_target_user_id uuid,
  p_gender_category text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rows integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager')
  ) THEN
    RAISE EXCEPTION 'Not authorized to update employee gender category.' USING ERRCODE = '42501';
  END IF;

  IF p_gender_category IS NOT NULL AND p_gender_category NOT IN ('male', 'female') THEN
    RAISE EXCEPTION 'Invalid gender category. Must be male, female, or null.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.users
  SET gender_category = p_gender_category,
      updated_at = pg_catalog.now()
  WHERE id = p_target_user_id;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Target employee not found.' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_user_gender_category(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_gender_category(uuid, text) TO authenticated;

COMMIT;
