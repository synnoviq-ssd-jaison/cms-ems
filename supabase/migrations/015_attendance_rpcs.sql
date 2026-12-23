-- Migration 015: Server-Side IST Attendance RPCs

BEGIN;

-- Align CHECK constraints with active / logged_out / late_short_hours states
ALTER TABLE public.attendance_sessions
  DROP CONSTRAINT IF EXISTS attendance_sessions_current_state_check,
  ADD CONSTRAINT attendance_sessions_current_state_check
  CHECK (current_state IN ('not_started', 'active', 'working', 'on_break', 'paused', 'logged_out', 'checked_out'));

ALTER TABLE public.attendance_sessions
  DROP CONSTRAINT IF EXISTS attendance_sessions_daily_status_check,
  ADD CONSTRAINT attendance_sessions_daily_status_check
  CHECK (daily_status IN ('pending', 'present', 'late', 'half_day', 'short_hours', 'late_short_hours', 'on_leave', 'weekly_off', 'absent'));

-- 1. Check In (IST 09:30 baseline)
CREATE OR REPLACE FUNCTION public.attendance_check_in()
RETURNS public.attendance_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_now_ist timestamp := v_now AT TIME ZONE 'Asia/Kolkata';
  v_work_date date := v_now_ist::date;
  v_login_time time := '09:30:00'::time;
  v_late_mins integer := 0;
  v_session public.attendance_sessions%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true
  ) THEN
    RAISE EXCEPTION 'Active authenticated user required.' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(s.login_time, '09:30:00'::time)
  INTO v_login_time
  FROM public.shift_schedule_config s
  WHERE s.is_active = true
  ORDER BY s.created_at ASC
  LIMIT 1;

  IF v_now_ist::time > v_login_time THEN
    v_late_mins := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (v_now_ist::time - v_login_time)) / 60))::integer;
  END IF;

  SELECT * INTO v_session
  FROM public.attendance_sessions
  WHERE user_id = v_uid AND work_date = v_work_date
  FOR UPDATE;

  IF FOUND THEN
    IF v_session.current_state = 'logged_out' OR v_session.check_out_at IS NOT NULL THEN
      RAISE EXCEPTION 'You have already checked out for today.' USING ERRCODE = 'P0001';
    END IF;
    IF v_session.check_in_at IS NOT NULL THEN
      RETURN v_session;
    END IF;

    UPDATE public.attendance_sessions
    SET check_in_at = v_now,
        current_state = 'active',
        late_mins = v_late_mins,
        updated_at = v_now
    WHERE id = v_session.id
    RETURNING * INTO v_session;
    RETURN v_session;
  END IF;

  INSERT INTO public.attendance_sessions (
    user_id, work_date, check_in_at, current_state, late_mins, updated_at
  ) VALUES (
    v_uid, v_work_date, v_now, 'active', v_late_mins, v_now
  )
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

REVOKE ALL ON FUNCTION public.attendance_check_in() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attendance_check_in() TO authenticated;

-- 2. Start Break / Authorized Pause
CREATE OR REPLACE FUNCTION public.attendance_start_break(
  p_break_type text,
  p_reason text DEFAULT NULL
)
RETURNS public.attendance_breaks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_work_date date := (v_now AT TIME ZONE 'Asia/Kolkata')::date;
  v_session public.attendance_sessions%ROWTYPE;
  v_break public.attendance_breaks%ROWTYPE;
  v_next_state text;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true
  ) THEN
    RAISE EXCEPTION 'Active authenticated user required.' USING ERRCODE = '42501';
  END IF;

  IF p_break_type NOT IN ('morning', 'lunch', 'evening', 'authorized_pause') THEN
    RAISE EXCEPTION 'Invalid break type.' USING ERRCODE = '22023';
  END IF;

  IF p_break_type = 'authorized_pause' AND (p_reason IS NULL OR pg_catalog.length(pg_catalog.btrim(p_reason)) < 3) THEN
    RAISE EXCEPTION 'Reason is required for an authorized pause.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_session
  FROM public.attendance_sessions
  WHERE user_id = v_uid AND work_date = v_work_date
  FOR UPDATE;

  IF NOT FOUND OR v_session.current_state NOT IN ('active', 'working') THEN
    RAISE EXCEPTION 'Cannot start break when session is not active.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.attendance_breaks (
    session_id, user_id, break_type, reason, started_at
  ) VALUES (
    v_session.id, v_uid, p_break_type, NULLIF(pg_catalog.btrim(p_reason), ''), v_now
  )
  RETURNING * INTO v_break;

  v_next_state := CASE WHEN p_break_type = 'authorized_pause' THEN 'paused' ELSE 'on_break' END;

  UPDATE public.attendance_sessions
  SET current_state = v_next_state,
      updated_at = v_now
  WHERE id = v_session.id;

  RETURN v_break;
END;
$$;

REVOKE ALL ON FUNCTION public.attendance_start_break(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attendance_start_break(text, text) TO authenticated;

-- 3. Resume Work (closes open break and computes over-break against shift_schedule_config + gender)
CREATE OR REPLACE FUNCTION public.attendance_resume_work()
RETURNS public.attendance_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_work_date date := (v_now AT TIME ZONE 'Asia/Kolkata')::date;
  v_session public.attendance_sessions%ROWTYPE;
  v_break public.attendance_breaks%ROWTYPE;
  v_cfg public.shift_schedule_config%ROWTYPE;
  v_gender text;
  v_duration_mins integer := 0;
  v_allowed_mins integer := 0;
  v_over_mins integer := 0;
  v_is_over boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authenticated user required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_session
  FROM public.attendance_sessions
  WHERE user_id = v_uid AND work_date = v_work_date
  FOR UPDATE;

  IF NOT FOUND OR v_session.current_state NOT IN ('on_break', 'paused') THEN
    RAISE EXCEPTION 'No active break or pause to resume from.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_break
  FROM public.attendance_breaks
  WHERE session_id = v_session.id AND ended_at IS NULL
  ORDER BY started_at DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    v_duration_mins := GREATEST(0, ROUND(EXTRACT(EPOCH FROM (v_now - v_break.started_at)) / 60))::integer;

    SELECT * INTO v_cfg
    FROM public.shift_schedule_config
    WHERE is_active = true
    ORDER BY created_at ASC
    LIMIT 1;

    SELECT u.gender_category INTO v_gender
    FROM public.users u
    WHERE u.id = v_uid;

    IF v_break.break_type = 'morning' THEN
      v_allowed_mins := COALESCE(v_cfg.morning_break_mins, 10);
    ELSIF v_break.break_type = 'evening' THEN
      v_allowed_mins := COALESCE(v_cfg.evening_break_mins, 10);
    ELSIF v_break.break_type = 'lunch' THEN
      v_allowed_mins := COALESCE(v_cfg.lunch_break_mins, 30);
    ELSE
      v_allowed_mins := v_duration_mins;
    END IF;

    IF v_break.break_type IN ('morning', 'lunch', 'evening') AND v_duration_mins > v_allowed_mins THEN
      v_is_over := true;
      v_over_mins := v_duration_mins - v_allowed_mins;
    END IF;

    UPDATE public.attendance_breaks
    SET ended_at = v_now,
        duration_mins = v_duration_mins,
        is_over_break = v_is_over
    WHERE id = v_break.id;
  END IF;

  UPDATE public.attendance_sessions
  SET current_state = 'active',
      over_break_mins = over_break_mins + v_over_mins,
      updated_at = v_now
  WHERE id = v_session.id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

REVOKE ALL ON FUNCTION public.attendance_resume_work() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attendance_resume_work() TO authenticated;

-- 4. Check Out (closes any open break, computes net_worked_mins & daily_status)
CREATE OR REPLACE FUNCTION public.attendance_check_out()
RETURNS public.attendance_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_work_date date := (v_now AT TIME ZONE 'Asia/Kolkata')::date;
  v_session public.attendance_sessions%ROWTYPE;
  v_total_break_mins integer := 0;
  v_gross_mins integer := 0;
  v_net_mins integer := 0;
  v_daily_status text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authenticated user required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_session
  FROM public.attendance_sessions
  WHERE user_id = v_uid AND work_date = v_work_date
  FOR UPDATE;

  IF NOT FOUND OR v_session.check_in_at IS NULL THEN
    RAISE EXCEPTION 'Cannot check out without checking in first.' USING ERRCODE = 'P0001';
  END IF;

  IF v_session.current_state = 'logged_out' OR v_session.check_out_at IS NOT NULL THEN
    RETURN v_session;
  END IF;

  IF v_session.current_state IN ('on_break', 'paused') THEN
    SELECT * INTO v_session FROM public.attendance_resume_work();
  END IF;

  SELECT COALESCE(SUM(b.duration_mins), 0)::integer
  INTO v_total_break_mins
  FROM public.attendance_breaks b
  WHERE b.session_id = v_session.id;

  v_gross_mins := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (v_now - v_session.check_in_at)) / 60))::integer;
  v_net_mins := GREATEST(0, v_gross_mins - v_total_break_mins);

  v_daily_status := CASE
    WHEN v_net_mins >= 490 THEN 'present'
    WHEN v_net_mins < 245 THEN 'half_day'
    ELSE 'late_short_hours'
  END;

  UPDATE public.attendance_sessions
  SET check_out_at = v_now,
      net_worked_mins = v_net_mins,
      daily_status = v_daily_status,
      current_state = 'logged_out',
      updated_at = v_now
  WHERE id = v_session.id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

REVOKE ALL ON FUNCTION public.attendance_check_out() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attendance_check_out() TO authenticated;

COMMIT;
