-- Migration 023: Add assigned_by attribution column to public.tasks

BEGIN;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS assigned_by uuid REFERENCES public.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_assigned_by
  ON public.tasks (assigned_by);

CREATE OR REPLACE FUNCTION private.set_task_assigned_by()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NEW.assigned_by IS NULL THEN
    NEW.assigned_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tasks_set_assigned_by ON public.tasks;
CREATE TRIGGER trg_tasks_set_assigned_by
  BEFORE INSERT ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION private.set_task_assigned_by();

COMMIT;
