-- Migration 014: Email Audit Logs & IST Attendance Tracking Schema

BEGIN;

-- 1. Employee Gender Category for Lunch Schedule Window
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS gender_category text
  CHECK (gender_category IN ('male', 'female'));

-- 2. SYNNOVIQ Official Shift Schedule Config (Mon-Sat IST, 490 mins net target, Sun off)
CREATE TABLE IF NOT EXISTS public.shift_schedule_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_code text NOT NULL UNIQUE DEFAULT 'SYNNOVIQ_DEFAULT',
  work_days text[] NOT NULL DEFAULT ARRAY['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  weekly_off_day text NOT NULL DEFAULT 'sun',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  login_time time NOT NULL DEFAULT '09:30:00',
  morning_break_start time NOT NULL DEFAULT '11:20:00',
  morning_break_end time NOT NULL DEFAULT '11:30:00',
  morning_break_mins integer NOT NULL DEFAULT 10,
  lunch_male_start time NOT NULL DEFAULT '12:30:00',
  lunch_male_end time NOT NULL DEFAULT '13:00:00',
  lunch_female_start time NOT NULL DEFAULT '13:00:00',
  lunch_female_end time NOT NULL DEFAULT '13:30:00',
  lunch_break_mins integer NOT NULL DEFAULT 30,
  evening_break_start time NOT NULL DEFAULT '16:20:00',
  evening_break_end time NOT NULL DEFAULT '16:30:00',
  evening_break_mins integer NOT NULL DEFAULT 10,
  logout_time time NOT NULL DEFAULT '18:30:00',
  daily_net_target_mins integer NOT NULL DEFAULT 490,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

INSERT INTO public.shift_schedule_config (
  schedule_code,
  work_days,
  weekly_off_day,
  timezone,
  login_time,
  morning_break_start,
  morning_break_end,
  morning_break_mins,
  lunch_male_start,
  lunch_male_end,
  lunch_female_start,
  lunch_female_end,
  lunch_break_mins,
  evening_break_start,
  evening_break_end,
  evening_break_mins,
  logout_time,
  daily_net_target_mins,
  is_active
) VALUES (
  'SYNNOVIQ_DEFAULT',
  ARRAY['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  'sun',
  'Asia/Kolkata',
  '09:30:00',
  '11:20:00',
  '11:30:00',
  10,
  '12:30:00',
  '13:00:00',
  '13:00:00',
  '13:30:00',
  30,
  '16:20:00',
  '16:30:00',
  10,
  '18:30:00',
  490,
  true
)
ON CONFLICT (schedule_code) DO NOTHING;

ALTER TABLE public.shift_schedule_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shift_schedule_config_read ON public.shift_schedule_config;
CREATE POLICY shift_schedule_config_read
  ON public.shift_schedule_config
  FOR SELECT TO authenticated
  USING (true);

REVOKE ALL ON TABLE public.shift_schedule_config FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.shift_schedule_config TO authenticated;

-- 3. Email Audit Logs (INSERT-only for authenticated/system; read-only for Director; NO UPDATE/DELETE)
CREATE TABLE IF NOT EXISTS public.email_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  direction text NOT NULL CHECK (direction IN ('outbound', 'inbound', 'system')),
  module text NOT NULL,
  event_type text NOT NULL,
  actor_email text,
  recipients text[] NOT NULL DEFAULT '{}',
  subject text NOT NULL,
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  provider_msg_id text,
  delivery_status text NOT NULL CHECK (delivery_status IN ('queued', 'sent', 'failed', 'bounced', 'skipped')),
  retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  last_error text,
  created_at_ist timestamp without time zone NOT NULL DEFAULT (pg_catalog.now() AT TIME ZONE 'Asia/Kolkata'),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_email_audit_logs_created_ist
  ON public.email_audit_logs (created_at_ist DESC);
CREATE INDEX IF NOT EXISTS idx_email_audit_logs_module_event
  ON public.email_audit_logs (module, event_type);

ALTER TABLE public.email_audit_logs ENABLE ROW LEVEL SECURITY;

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

-- 4. Attendance Sessions (Server-side IST tracking)
CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  work_date date NOT NULL DEFAULT ((pg_catalog.now() AT TIME ZONE 'Asia/Kolkata')::date),
  check_in_at timestamptz,
  check_out_at timestamptz,
  current_state text NOT NULL DEFAULT 'not_started'
    CHECK (current_state IN ('not_started', 'working', 'on_break', 'paused', 'checked_out')),
  net_worked_mins integer NOT NULL DEFAULT 0 CHECK (net_worked_mins >= 0),
  late_mins integer NOT NULL DEFAULT 0 CHECK (late_mins >= 0),
  over_break_mins integer NOT NULL DEFAULT 0 CHECK (over_break_mins >= 0),
  daily_status text NOT NULL DEFAULT 'pending'
    CHECK (daily_status IN ('pending', 'present', 'late', 'half_day', 'short_hours', 'on_leave', 'weekly_off', 'absent')),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT attendance_sessions_user_work_date_key UNIQUE (user_id, work_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_work_date
  ON public.attendance_sessions (work_date DESC);

ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;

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

-- 5. Attendance Breaks
CREATE TABLE IF NOT EXISTS public.attendance_breaks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  break_type text NOT NULL CHECK (break_type IN ('morning', 'lunch', 'evening', 'authorized_pause')),
  reason text,
  started_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  ended_at timestamptz,
  duration_mins integer NOT NULL DEFAULT 0 CHECK (duration_mins >= 0),
  is_over_break boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_attendance_breaks_session
  ON public.attendance_breaks (session_id, started_at);

ALTER TABLE public.attendance_breaks ENABLE ROW LEVEL SECURITY;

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

COMMIT;
