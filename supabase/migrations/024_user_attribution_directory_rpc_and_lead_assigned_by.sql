-- Migration 024: Add RLS-safe list_user_attribution_directory() RPC and leads.assigned_by

BEGIN;

-- 1. Safe non-sensitive directory attribution RPC for all active authenticated users
--    Exposes only id, full_name, role, department, is_active (no email, capacity, or gender).
CREATE OR REPLACE FUNCTION public.list_user_attribution_directory()
RETURNS TABLE (
  id uuid,
  full_name text,
  role text,
  department text,
  is_active boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users me WHERE me.id = v_uid AND me.is_active = true
  ) THEN
    RAISE EXCEPTION 'Active authenticated user required.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.full_name,
    u.role::text,
    u.department,
    u.is_active
  FROM public.users u
  ORDER BY u.full_name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_user_attribution_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_user_attribution_directory() TO authenticated;

-- 2. Add assigned_by attribution column to public.leads
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS assigned_by uuid REFERENCES public.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_leads_assigned_by
  ON public.leads (assigned_by);

CREATE OR REPLACE FUNCTION private.set_lead_assigned_by()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.assigned_by IS NULL THEN
      NEW.assigned_by := COALESCE(auth.uid(), NEW.owner_id);
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id AND auth.uid() IS NOT NULL THEN
      NEW.assigned_by := auth.uid();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_set_assigned_by ON public.leads;
CREATE TRIGGER trg_leads_set_assigned_by
  BEFORE INSERT OR UPDATE ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION private.set_lead_assigned_by();

-- Backfill existing leads so legacy records do not show N/A for Assigned By
UPDATE public.leads
SET assigned_by = owner_id
WHERE assigned_by IS NULL
  AND owner_id IS NOT NULL;

COMMIT;
