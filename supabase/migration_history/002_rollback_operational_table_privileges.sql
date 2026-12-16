-- SUPERSEDED BY 003_rollback_operational_table_privileges.sql — NOT APPLIED
-- Preserved for audit purposes only.
REVOKE SELECT, INSERT, UPDATE ON TABLE public.tasks FROM authenticated;
REVOKE SELECT, INSERT, UPDATE ON TABLE public.leaves FROM authenticated;
REVOKE SELECT, INSERT, UPDATE ON TABLE public.commercial_submissions FROM authenticated;
REVOKE SELECT, INSERT, UPDATE ON TABLE public.time_logs FROM authenticated;
REVOKE SELECT, INSERT, UPDATE ON TABLE public.projects FROM authenticated;
