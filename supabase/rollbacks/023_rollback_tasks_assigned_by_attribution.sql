-- Rollback 023

BEGIN;

DROP TRIGGER IF EXISTS trg_tasks_set_assigned_by ON public.tasks;
DROP FUNCTION IF EXISTS private.set_task_assigned_by();
DROP INDEX IF EXISTS public.idx_tasks_assigned_by;
ALTER TABLE public.tasks DROP COLUMN IF EXISTS assigned_by;

COMMIT;
