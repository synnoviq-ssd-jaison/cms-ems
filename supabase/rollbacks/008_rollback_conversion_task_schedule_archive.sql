-- Rollback for Migration 008
BEGIN;
DROP FUNCTION IF EXISTS public.restore_task(uuid);
DROP FUNCTION IF EXISTS public.restore_client(uuid);
DROP FUNCTION IF EXISTS public.restore_lead(uuid);
DROP FUNCTION IF EXISTS public.restore_project(uuid);
ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_end_after_start_check;
ALTER TABLE public.tasks
  DROP COLUMN IF EXISTS start_at,
  DROP COLUMN IF EXISTS end_at,
  DROP COLUMN IF EXISTS archived_by,
  DROP COLUMN IF EXISTS archived_at,
  DROP COLUMN IF EXISTS restored_by,
  DROP COLUMN IF EXISTS restored_at;
ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_end_after_start_check;
ALTER TABLE public.projects
  DROP COLUMN IF EXISTS allocation_type,
  DROP COLUMN IF EXISTS allocated_department,
  DROP COLUMN IF EXISTS allocated_team_id,
  DROP COLUMN IF EXISTS allocated_user_id,
  DROP COLUMN IF EXISTS start_date,
  DROP COLUMN IF EXISTS end_date,
  DROP COLUMN IF EXISTS deadline,
  DROP COLUMN IF EXISTS archived_by,
  DROP COLUMN IF EXISTS archived_at,
  DROP COLUMN IF EXISTS restored_by,
  DROP COLUMN IF EXISTS restored_at;
ALTER TABLE public.clients
  DROP COLUMN IF EXISTS archived_by,
  DROP COLUMN IF EXISTS archived_at,
  DROP COLUMN IF EXISTS restored_by,
  DROP COLUMN IF EXISTS restored_at;
ALTER TABLE public.leads
  DROP COLUMN IF EXISTS archived_by,
  DROP COLUMN IF EXISTS archived_at,
  DROP COLUMN IF EXISTS restored_by,
  DROP COLUMN IF EXISTS restored_at;
DROP TABLE IF EXISTS public.team_members;
DROP TABLE IF EXISTS public.teams;
COMMIT;
