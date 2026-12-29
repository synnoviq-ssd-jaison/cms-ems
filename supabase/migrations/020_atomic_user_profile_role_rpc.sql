-- Migration 020: Atomic user profile and role update/create RPCs (DEF-EMS-08)
-- Replaces sequential non-atomic calls to update_user_profile / create_user_profile
-- + set_user_role (+ set_user_gender_category on profile edit) with single-transaction RPCs.
-- NOTE: Frozen base migration 001_initial_schema.sql is not stored in this repository.
--       Before applying to staging/prod, verify existing pg_get_functiondef() bodies for
--       public.update_user_profile, public.create_user_profile, and public.set_user_role
--       plus public.users column types/constraints/triggers (see DEF-EMS-08 report).
--       Requires prior migrations 001-019. Do NOT apply to production without isolated
--       DB validation and TL sign-off.

BEGIN;

-- =============================================================================
-- 1. Atomic profile + optional gender_category + optional role UPDATE
--    - Strictly UPDATE-only: missing target row raises P0002 (never upserts).
--    - Explicit boolean flags distinguish omitted fields from intentional NULL clears
--      (e.g. clearing gender_category to NULL via p_update_gender_category = true).
--    - Uses pg_catalog.jsonb_populate_record so role and daily_capacity_hrs coerce
--      to the exact underlying column types on public.users (enum or text/check,
--      integer or numeric) without assuming base enum names.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.update_user_profile_and_role(
  p_target_user_id uuid,
  p_full_name text,
  p_department text,
  p_daily_capacity_hrs numeric,
  p_is_active boolean,
  p_update_role boolean DEFAULT false,
  p_role text DEFAULT NULL,
  p_update_gender_category boolean DEFAULT false,
  p_gender_category text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_full_name text;
  v_department text;
  v_do_role boolean := COALESCE(p_update_role, false);
  v_do_gender boolean := COALESCE(p_update_gender_category, false);
  v_capacity_json jsonb;
  v_patch jsonb;
  v_existing public.users%ROWTYPE;
  v_typed public.users%ROWTYPE;
  v_updated public.users%ROWTYPE;
  v_rows integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = v_uid
      AND u.is_active = true
      AND u.role = 'director'
  ) THEN
    RAISE EXCEPTION 'Only active directors can update employee profiles and roles.'
      USING ERRCODE = '42501';
  END IF;

  IF p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'Target employee ID is required.'
      USING ERRCODE = '22023';
  END IF;

  v_full_name := pg_catalog.btrim(p_full_name);
  IF v_full_name IS NULL OR pg_catalog.length(v_full_name) < 2 THEN
    RAISE EXCEPTION 'Full name must be at least 2 characters.'
      USING ERRCODE = '22023';
  END IF;

  v_department := pg_catalog.btrim(p_department);
  IF v_department IS NULL OR pg_catalog.length(v_department) < 1 THEN
    RAISE EXCEPTION 'Department is required and must be a non-empty string.'
      USING ERRCODE = '22023';
  END IF;

  -- Rejects NULL, < 1, > 24, NaN, -Infinity, and +Infinity.
  IF p_daily_capacity_hrs IS NULL OR NOT (p_daily_capacity_hrs >= 1 AND p_daily_capacity_hrs <= 24) THEN
    RAISE EXCEPTION 'daily_capacity_hrs must be a number between 1 and 24.'
      USING ERRCODE = '22023';
  END IF;

  IF p_is_active IS NULL THEN
    RAISE EXCEPTION 'is_active must be a boolean.'
      USING ERRCODE = '22023';
  END IF;

  IF v_do_role AND (
    p_role IS NULL
    OR p_role NOT IN ('director', 'system_manager', 'dept_lead', 'employee')
  ) THEN
    RAISE EXCEPTION 'Invalid role. Must be one of: director, system_manager, dept_lead, employee.'
      USING ERRCODE = '22023';
  END IF;

  IF v_do_gender AND p_gender_category IS NOT NULL AND p_gender_category NOT IN ('male', 'female') THEN
    RAISE EXCEPTION 'Invalid gender category. Must be male, female, or null.'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_existing
  FROM public.users
  WHERE id = p_target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target employee not found.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Emit whole-number capacities without a decimal point so integer columns coerce cleanly.
  IF p_daily_capacity_hrs = pg_catalog.trunc(p_daily_capacity_hrs) THEN
    v_capacity_json := pg_catalog.to_jsonb(pg_catalog.trunc(p_daily_capacity_hrs)::bigint);
  ELSE
    v_capacity_json := pg_catalog.to_jsonb(p_daily_capacity_hrs);
  END IF;

  IF v_do_role THEN
    v_patch := pg_catalog.jsonb_build_object(
      'daily_capacity_hrs', v_capacity_json,
      'role', p_role
    );
  ELSE
    v_patch := pg_catalog.jsonb_build_object(
      'daily_capacity_hrs', v_capacity_json
    );
  END IF;

  v_typed := pg_catalog.jsonb_populate_record(v_existing, v_patch);

  UPDATE public.users
  SET full_name = v_full_name,
      department = v_department,
      daily_capacity_hrs = v_typed.daily_capacity_hrs,
      is_active = p_is_active,
      role = CASE WHEN v_do_role THEN v_typed.role ELSE role END,
      gender_category = CASE WHEN v_do_gender THEN p_gender_category ELSE gender_category END,
      updated_at = pg_catalog.now()
  WHERE id = p_target_user_id
  RETURNING * INTO v_updated;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Target employee not found.'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'id', v_updated.id,
    'email', v_updated.email,
    'full_name', v_updated.full_name,
    'role', v_updated.role::text,
    'department', v_updated.department,
    'daily_capacity_hrs', v_updated.daily_capacity_hrs,
    'is_active', v_updated.is_active,
    'gender_category', v_updated.gender_category,
    'created_at', v_updated.created_at,
    'updated_at', v_updated.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.update_user_profile_and_role(uuid, text, text, numeric, boolean, boolean, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_user_profile_and_role(uuid, text, text, numeric, boolean, boolean, text, boolean, text) TO authenticated;

-- =============================================================================
-- 2. Atomic profile + role INSERT for admin-invite-user fallback path
--    - Used only when the auth.users trigger has not created public.users yet.
--    - Pulls authoritative email from auth.users and inserts profile + role in
--      a single statement with no default-role window.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.create_user_profile_and_role(
  p_target_user_id uuid,
  p_full_name text,
  p_department text,
  p_daily_capacity_hrs numeric,
  p_is_active boolean,
  p_role text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_full_name text;
  v_department text;
  v_email text;
  v_capacity_json jsonb;
  v_typed public.users%ROWTYPE;
  v_inserted public.users%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = v_uid
      AND u.is_active = true
      AND u.role = 'director'
  ) THEN
    RAISE EXCEPTION 'Only active directors can create employee profiles and roles.'
      USING ERRCODE = '42501';
  END IF;

  IF p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'Target employee ID is required.'
      USING ERRCODE = '22023';
  END IF;

  v_full_name := pg_catalog.btrim(p_full_name);
  IF v_full_name IS NULL OR pg_catalog.length(v_full_name) < 2 THEN
    RAISE EXCEPTION 'Full name must be at least 2 characters.'
      USING ERRCODE = '22023';
  END IF;

  v_department := pg_catalog.btrim(p_department);
  IF v_department IS NULL OR pg_catalog.length(v_department) < 1 THEN
    RAISE EXCEPTION 'Department is required and must be a non-empty string.'
      USING ERRCODE = '22023';
  END IF;

  IF p_daily_capacity_hrs IS NULL OR NOT (p_daily_capacity_hrs >= 1 AND p_daily_capacity_hrs <= 24) THEN
    RAISE EXCEPTION 'daily_capacity_hrs must be a number between 1 and 24.'
      USING ERRCODE = '22023';
  END IF;

  IF p_is_active IS NULL THEN
    RAISE EXCEPTION 'is_active must be a boolean.'
      USING ERRCODE = '22023';
  END IF;

  IF p_role IS NULL OR p_role NOT IN ('director', 'system_manager', 'dept_lead', 'employee') THEN
    RAISE EXCEPTION 'Invalid role. Must be one of: director, system_manager, dept_lead, employee.'
      USING ERRCODE = '22023';
  END IF;

  SELECT au.email
  INTO v_email
  FROM auth.users au
  WHERE au.id = p_target_user_id;

  IF NOT FOUND OR v_email IS NULL OR pg_catalog.btrim(v_email) = '' THEN
    RAISE EXCEPTION 'Target auth user not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_daily_capacity_hrs = pg_catalog.trunc(p_daily_capacity_hrs) THEN
    v_capacity_json := pg_catalog.to_jsonb(pg_catalog.trunc(p_daily_capacity_hrs)::bigint);
  ELSE
    v_capacity_json := pg_catalog.to_jsonb(p_daily_capacity_hrs);
  END IF;

  v_typed := pg_catalog.jsonb_populate_record(
    NULL::public.users,
    pg_catalog.jsonb_build_object(
      'daily_capacity_hrs', v_capacity_json,
      'role', p_role
    )
  );

  INSERT INTO public.users (
    id,
    email,
    full_name,
    role,
    department,
    daily_capacity_hrs,
    is_active,
    created_at,
    updated_at
  )
  VALUES (
    p_target_user_id,
    pg_catalog.lower(pg_catalog.btrim(v_email)),
    v_full_name,
    v_typed.role,
    v_department,
    v_typed.daily_capacity_hrs,
    p_is_active,
    pg_catalog.now(),
    pg_catalog.now()
  )
  RETURNING * INTO v_inserted;

  RETURN pg_catalog.jsonb_build_object(
    'id', v_inserted.id,
    'email', v_inserted.email,
    'full_name', v_inserted.full_name,
    'role', v_inserted.role::text,
    'department', v_inserted.department,
    'daily_capacity_hrs', v_inserted.daily_capacity_hrs,
    'is_active', v_inserted.is_active,
    'gender_category', v_inserted.gender_category,
    'created_at', v_inserted.created_at,
    'updated_at', v_inserted.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_user_profile_and_role(uuid, text, text, numeric, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_user_profile_and_role(uuid, text, text, numeric, boolean, text) TO authenticated;

COMMIT;
