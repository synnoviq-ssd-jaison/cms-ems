-- Migration 019: Server-side start_my_timer RPC (eliminates client clock skew / Future work log errors)

BEGIN;

CREATE OR REPLACE FUNCTION public.start_my_timer(
  p_task_id uuid,
  p_is_billable boolean DEFAULT true,
  p_work_note text DEFAULT NULL
)
RETURNS public.time_logs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_log_date date := (v_now AT TIME ZONE 'Asia/Kolkata')::date;
  v_row public.time_logs;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true
  ) THEN
    RAISE EXCEPTION 'Active authenticated user required.' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.time_logs tl
    WHERE tl.user_id = v_uid
      AND tl.started_at IS NOT NULL
      AND tl.ended_at IS NULL
      AND tl.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'An active timer is already running. Stop it before starting a new one.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.time_logs (
    task_id,
    user_id,
    log_date,
    started_at,
    is_billable,
    work_note
  )
  VALUES (
    p_task_id,
    v_uid,
    v_log_date,
    v_now,
    COALESCE(p_is_billable, true),
    NULLIF(pg_catalog.btrim(p_work_note), '')
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.start_my_timer(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_my_timer(uuid, boolean, text) TO authenticated;

COMMIT;
