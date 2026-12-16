-- SUPERSEDED BY 003_fix_operational_table_privileges.sql — NOT APPLIED
-- Preserved for audit purposes only (kept outside supabase/migrations/ so it is never auto-executed).
GRANT SELECT, INSERT, UPDATE ON TABLE public.tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.leaves TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.commercial_submissions TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.time_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.projects TO authenticated;
