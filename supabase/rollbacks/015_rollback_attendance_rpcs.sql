-- Rollback 015: Drop Attendance RPCs

BEGIN;

DROP FUNCTION IF EXISTS public.attendance_check_out();
DROP FUNCTION IF EXISTS public.attendance_resume_work();
DROP FUNCTION IF EXISTS public.attendance_start_break(text, text);
DROP FUNCTION IF EXISTS public.attendance_check_in();

COMMIT;
