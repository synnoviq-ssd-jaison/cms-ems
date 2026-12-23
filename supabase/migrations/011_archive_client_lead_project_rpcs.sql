-- Migration 011: Authorized Archive RPCs for Clients, Leads, and Projects

BEGIN;

CREATE OR REPLACE FUNCTION public.archive_client(p_client_id uuid)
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
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to archive clients.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.clients
  SET deleted_at = pg_catalog.now(),
      archived_by = v_uid,
      archived_at = pg_catalog.now()
  WHERE id = p_client_id
    AND deleted_at IS NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Client not found or already archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_client(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_client(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_lead(p_lead_id uuid)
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
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to archive leads.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.leads
  SET deleted_at = pg_catalog.now(),
      archived_by = v_uid,
      archived_at = pg_catalog.now()
  WHERE id = p_lead_id
    AND deleted_at IS NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Lead not found or already archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_lead(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_lead(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_project(p_project_id uuid)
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
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to archive projects.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.projects
  SET deleted_at = pg_catalog.now(),
      archived_by = v_uid,
      archived_at = pg_catalog.now()
  WHERE id = p_project_id
    AND deleted_at IS NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Project not found or already archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_project(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_project(uuid) TO authenticated;

COMMIT;
