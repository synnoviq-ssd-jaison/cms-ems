-- Rollback 024

BEGIN;

DROP TRIGGER IF EXISTS trg_leads_set_assigned_by ON public.leads;
DROP FUNCTION IF EXISTS private.set_lead_assigned_by();
DROP INDEX IF EXISTS public.idx_leads_assigned_by;
ALTER TABLE public.leads DROP COLUMN IF EXISTS assigned_by;

DROP FUNCTION IF EXISTS public.list_user_attribution_directory();

COMMIT;
