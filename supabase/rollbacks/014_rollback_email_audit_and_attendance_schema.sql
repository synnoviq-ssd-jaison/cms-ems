-- Rollback 014: Drop Attendance, Email Audit, Shift Schedule tables and gender_category

BEGIN;

DROP TABLE IF EXISTS public.attendance_breaks;
DROP TABLE IF EXISTS public.attendance_sessions;
DROP TABLE IF EXISTS public.email_audit_logs;
DROP TABLE IF EXISTS public.shift_schedule_config;

ALTER TABLE public.users
  DROP COLUMN IF EXISTS gender_category;

COMMIT;
