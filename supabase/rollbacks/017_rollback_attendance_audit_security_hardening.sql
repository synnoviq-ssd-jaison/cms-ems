-- Rollback for Migration 017: Restore pre-017 RPC definitions, RLS policies, and grants.
--
-- SECURITY WARNING:
-- Rolling back Migration 017 reopens the previously identified security gaps:
--   1. Direct authenticated INSERT/UPDATE access on public.attendance_sessions and public.attendance_breaks.
--   2. Direct authenticated INSERT access on public.email_audit_logs.
--   3. Cross-department dept_lead access in attendance reads, leave document storage reads,
--      and archive/restore/leave-review RPCs.
--   4. system_manager execution access to public.set_user_gender_category(uuid, text).
-- Do NOT execute outside an approved isolated database or emergency recovery.
-- Existing business data is preserved.

BEGIN;

-- 1. Restore Migration 016 set_user_gender_category (director + system_manager)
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

-- 2. Restore Migration 013 review_leave_with_policy
CREATE OR REPLACE FUNCTION public.review_leave_with_policy(
  p_leave_id uuid,
  p_decision public.review_status,
  p_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_leave public.leaves%ROWTYPE;
  v_day date;
  v_month_key text;
  v_month_paid jsonb := '{}'::jsonb;
  v_month_new_paid numeric(5,2);
  v_used_paid numeric(5,2);
  v_paid numeric(5,2) := 0;
  v_unpaid numeric(5,2) := 0;
  v_class text;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to review leave requests.' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_leave FROM public.leaves WHERE id = p_leave_id FOR UPDATE;
  IF NOT FOUND OR v_leave.status <> 'pending' THEN
    RAISE EXCEPTION 'Leave request not found or already reviewed.' USING ERRCODE = 'P0002';
  END IF;

  IF p_decision = 'rejected' THEN
    UPDATE public.leaves
    SET status = 'rejected',
        approved_by = v_uid,
        rejection_note = NULLIF(pg_catalog.btrim(p_note), ''),
        paid_days = 0,
        unpaid_days = 0,
        payment_classification = NULL
    WHERE id = p_leave_id;
    RETURN;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_leave.user_id::text));

  v_day := v_leave.start_date;
  WHILE v_day <= v_leave.end_date LOOP
    v_month_key := pg_catalog.to_char(v_day, 'YYYY-MM');
    v_month_new_paid := COALESCE((v_month_paid ->> v_month_key)::numeric, 0);

    SELECT COALESCE(SUM(
      GREATEST(
        0,
        LEAST(l.end_date, (date_trunc('month', v_day) + interval '1 month - 1 day')::date)
        - GREATEST(l.start_date, date_trunc('month', v_day)::date) + 1
      )
    ), 0)
    INTO v_used_paid
    FROM public.leaves l
    WHERE l.user_id = v_leave.user_id
      AND l.status = 'approved'
      AND l.id <> v_leave.id
      AND l.deleted_at IS NULL
      AND l.start_date <= (date_trunc('month', v_day) + interval '1 month - 1 day')::date
      AND l.end_date >= date_trunc('month', v_day)::date;

    IF (v_used_paid + v_month_new_paid) < 2 THEN
      v_paid := v_paid + 1;
      v_month_paid := pg_catalog.jsonb_set(
        v_month_paid,
        ARRAY[v_month_key],
        pg_catalog.to_jsonb(v_month_new_paid + 1),
        true
      );
    ELSE
      v_unpaid := v_unpaid + 1;
    END IF;

    v_day := v_day + 1;
  END LOOP;

  IF v_paid > 0 AND v_unpaid > 0 THEN
    v_class := 'partially_paid';
  ELSIF v_paid > 0 THEN
    v_class := 'paid';
  ELSE
    v_class := 'unpaid';
  END IF;

  UPDATE public.leaves
  SET status = 'approved',
      approved_by = v_uid,
      paid_days = v_paid,
      unpaid_days = v_unpaid,
      payment_classification = v_class
  WHERE id = p_leave_id;
END;
$$;

REVOKE ALL ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) TO authenticated;

-- 3. Restore Migration 011 Archive RPCs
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

-- 4. Restore Migration 010 List Archived Records RPCs
CREATE OR REPLACE FUNCTION public.list_archived_clients()
RETURNS TABLE (
  id uuid,
  short_code text,
  company_name text,
  country text,
  primary_contact text,
  email text,
  phone text,
  owner_id uuid,
  deleted_at timestamptz,
  archived_by uuid,
  archived_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to view archived clients.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT c.id, c.short_code, c.company_name, c.country, c.primary_contact, c.email, c.phone,
         c.owner_id, c.deleted_at, c.archived_by, c.archived_at, c.created_at, c.updated_at
  FROM public.clients c
  WHERE c.deleted_at IS NOT NULL
  ORDER BY c.deleted_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_archived_clients() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_archived_clients() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_archived_leads()
RETURNS TABLE (
  id uuid,
  short_code text,
  client_id uuid,
  prospect_name text,
  country text,
  title text,
  source text,
  stage text,
  owner_id uuid,
  next_followup_at timestamptz,
  next_action text,
  outcome text,
  proposal_url text,
  proposal_version integer,
  deleted_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to view archived leads.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT l.id, l.short_code, l.client_id, l.prospect_name, l.country, l.title, l.source,
         l.stage::text, l.owner_id, l.next_followup_at, l.next_action, l.outcome, l.proposal_url,
         l.proposal_version, l.deleted_at, l.created_at, l.updated_at
  FROM public.leads l
  WHERE l.deleted_at IS NOT NULL
  ORDER BY l.deleted_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_archived_leads() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_archived_leads() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_archived_projects()
RETURNS TABLE (
  id uuid,
  short_code text,
  project_code text,
  client_id uuid,
  lead_id uuid,
  name text,
  scope_summary text,
  deliverables text,
  agreement_reference text,
  lead_owner_id uuid,
  allocation_type text,
  allocated_department text,
  allocated_team_id uuid,
  allocated_user_id uuid,
  start_date date,
  target_end date,
  end_date date,
  deadline date,
  status text,
  drive_folder_url text,
  deleted_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to view archived projects.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT p.id, p.short_code, p.project_code, p.client_id, p.lead_id, p.name, p.scope_summary,
         p.deliverables, p.agreement_reference, p.lead_owner_id, p.allocation_type,
         p.allocated_department, p.allocated_team_id, p.allocated_user_id, p.start_date,
         p.target_end, p.end_date, p.deadline, p.status::text, p.drive_folder_url, p.deleted_at,
         p.created_at, p.updated_at
  FROM public.projects p
  WHERE p.deleted_at IS NOT NULL
  ORDER BY p.deleted_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_archived_projects() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_archived_projects() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_archived_tasks()
RETURNS TABLE (
  id uuid,
  short_code text,
  project_id uuid,
  milestone_id uuid,
  assignee_id uuid,
  title text,
  dod_criteria text,
  priority text,
  est_hours numeric,
  status text,
  due_date date,
  start_at timestamptz,
  end_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to view archived tasks.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT t.id, t.short_code, t.project_id, t.milestone_id, t.assignee_id, t.title, t.dod_criteria,
         t.priority::text, t.est_hours, t.status::text, t.due_date, t.start_at, t.end_at, t.deleted_at,
         t.created_at, t.updated_at
  FROM public.tasks t
  WHERE t.deleted_at IS NOT NULL
  ORDER BY t.deleted_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_archived_tasks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_archived_tasks() TO authenticated;

-- 5. Restore Migration 008 Restore RPCs
CREATE OR REPLACE FUNCTION public.restore_task(p_task_id uuid)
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
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to restore tasks.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.tasks
  SET deleted_at = NULL,
      restored_by = v_uid,
      restored_at = pg_catalog.now()
  WHERE id = p_task_id
    AND deleted_at IS NOT NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Task not found or not archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_task(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_task(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_client(p_client_id uuid)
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
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to restore clients.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.clients
  SET deleted_at = NULL,
      restored_by = v_uid,
      restored_at = pg_catalog.now()
  WHERE id = p_client_id AND deleted_at IS NOT NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Client not found or not archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_client(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_client(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_lead(p_lead_id uuid)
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
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to restore leads.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.leads
  SET deleted_at = NULL,
      restored_by = v_uid,
      restored_at = pg_catalog.now()
  WHERE id = p_lead_id AND deleted_at IS NOT NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Lead not found or not archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_lead(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_lead(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_project(p_project_id uuid)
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
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to restore projects.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.projects
  SET deleted_at = NULL,
      restored_by = v_uid,
      restored_at = pg_catalog.now()
  WHERE id = p_project_id AND deleted_at IS NOT NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Project not found or not archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_project(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_project(uuid) TO authenticated;

-- 6. Restore Migration 015 attendance_resume_work and attendance_check_out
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

-- 7. Restore Migration 014 policies and grants on email_audit_logs, attendance_sessions, attendance_breaks
DROP POLICY IF EXISTS email_audit_logs_director_read ON public.email_audit_logs;
CREATE POLICY email_audit_logs_director_read
  ON public.email_audit_logs
  FOR SELECT TO authenticated
  USING (private.role_of_me() = 'director');

DROP POLICY IF EXISTS email_audit_logs_auth_insert ON public.email_audit_logs;
CREATE POLICY email_audit_logs_auth_insert
  ON public.email_audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

REVOKE ALL ON TABLE public.email_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.email_audit_logs TO authenticated;

DROP POLICY IF EXISTS attendance_sessions_read ON public.attendance_sessions;
CREATE POLICY attendance_sessions_read
  ON public.attendance_sessions
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR private.role_of_me() IN ('director', 'system_manager', 'dept_lead')
  );

DROP POLICY IF EXISTS attendance_sessions_own_insert ON public.attendance_sessions;
CREATE POLICY attendance_sessions_own_insert
  ON public.attendance_sessions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS attendance_sessions_own_update ON public.attendance_sessions;
CREATE POLICY attendance_sessions_own_update
  ON public.attendance_sessions
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    OR private.role_of_me() IN ('director', 'system_manager')
  )
  WITH CHECK (
    user_id = auth.uid()
    OR private.role_of_me() IN ('director', 'system_manager')
  );

REVOKE ALL ON TABLE public.attendance_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.attendance_sessions TO authenticated;

DROP POLICY IF EXISTS attendance_breaks_read ON public.attendance_breaks;
CREATE POLICY attendance_breaks_read
  ON public.attendance_breaks
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR private.role_of_me() IN ('director', 'system_manager', 'dept_lead')
  );

DROP POLICY IF EXISTS attendance_breaks_own_insert ON public.attendance_breaks;
CREATE POLICY attendance_breaks_own_insert
  ON public.attendance_breaks
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.attendance_sessions s
      WHERE s.id = session_id AND s.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS attendance_breaks_own_update ON public.attendance_breaks;
CREATE POLICY attendance_breaks_own_update
  ON public.attendance_breaks
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    OR private.role_of_me() IN ('director', 'system_manager')
  )
  WITH CHECK (
    user_id = auth.uid()
    OR private.role_of_me() IN ('director', 'system_manager')
  );

REVOKE ALL ON TABLE public.attendance_breaks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.attendance_breaks TO authenticated;

-- 8. Restore Migration 009 leave_docs_authorized_read storage policy BEFORE dropping helper functions
DROP POLICY IF EXISTS leave_docs_authorized_read ON storage.objects;
CREATE POLICY leave_docs_authorized_read
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'leave-documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR private.role_of_me() IN ('director', 'system_manager', 'dept_lead')
    )
  );

-- 9. Drop internal helpers introduced by Migration 017
DROP FUNCTION IF EXISTS private.try_parse_uuid(text);
DROP FUNCTION IF EXISTS private.can_dept_lead_manage_project(uuid, uuid);
DROP FUNCTION IF EXISTS private.actor_matches_department(uuid, text);
DROP FUNCTION IF EXISTS private.same_active_department(uuid, uuid);

COMMIT;
