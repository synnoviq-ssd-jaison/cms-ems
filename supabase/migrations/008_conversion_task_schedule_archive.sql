-- Migration 008: Lead-to-Project Allocation, Task Start/End Date-Time, and Archive/Restore Audit

BEGIN;

-- 1. Optional Teams support for Project Allocation
CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  department text NOT NULL,
  lead_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.team_members (
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, user_id)
);

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS teams_read ON public.teams;
CREATE POLICY teams_read ON public.teams FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS team_members_read ON public.team_members;
CREATE POLICY team_members_read ON public.team_members FOR SELECT TO authenticated USING (true);
GRANT SELECT ON TABLE public.teams, public.team_members TO authenticated;

-- 2. Project allocation & schedule fields
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS allocation_type text CHECK (allocation_type IN ('department', 'team', 'employee')),
  ADD COLUMN IF NOT EXISTS allocated_department text,
  ADD COLUMN IF NOT EXISTS allocated_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS allocated_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS end_date date,
  ADD COLUMN IF NOT EXISTS deadline date,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS restored_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS restored_at timestamptz;

ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS projects_end_after_start_check,
  ADD CONSTRAINT projects_end_after_start_check
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date);

-- Update project visibility to include department/team/employee allocations
CREATE OR REPLACE FUNCTION private.can_read_project(pid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT private.can_manage_project(pid)
    OR (
      private.role_of_me() IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.projects p
        JOIN public.users me ON me.id = auth.uid() AND me.is_active = true
        WHERE p.id = pid
          AND p.deleted_at IS NULL
          AND (
            p.lead_owner_id = auth.uid()
            OR p.allocated_user_id = auth.uid()
            OR (me.role = 'dept_lead' AND p.allocation_type = 'department' AND p.allocated_department = me.department)
            OR (p.allocation_type = 'team' AND EXISTS (
              SELECT 1 FROM public.team_members tm WHERE tm.team_id = p.allocated_team_id AND tm.user_id = auth.uid()
            ))
            OR EXISTS (
              SELECT 1 FROM public.tasks t WHERE t.project_id = p.id AND t.assignee_id = auth.uid() AND t.deleted_at IS NULL
            )
          )
      )
    );
$$;

-- 3. Task start/end timestamps + archive/restore audit columns
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS start_at timestamptz,
  ADD COLUMN IF NOT EXISTS end_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS restored_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS restored_at timestamptz;

ALTER TABLE public.tasks
  DROP CONSTRAINT IF EXISTS tasks_end_after_start_check,
  ADD CONSTRAINT tasks_end_after_start_check
  CHECK (end_at IS NULL OR start_at IS NULL OR end_at > start_at);

-- 4. Archive/Restore audit columns on clients & leads
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS restored_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS restored_at timestamptz;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS restored_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS restored_at timestamptz;

-- 5. Authorized Restore Task RPC (mirrors archive_task security)
CREATE OR REPLACE FUNCTION public.restore_task(p_task_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rows integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to restore tasks.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.tasks
  SET deleted_at = NULL,
      restored_by = v_uid,
      restored_at = pg_catalog.now()
  WHERE id = p_task_id
    AND deleted_at IS NOT NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Task not found or not archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_task(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_task(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_client(p_client_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rows integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to restore clients.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.clients
  SET deleted_at = NULL,
      restored_by = v_uid,
      restored_at = pg_catalog.now()
  WHERE id = p_client_id AND deleted_at IS NOT NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Client not found or not archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_client(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_client(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_lead(p_lead_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rows integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to restore leads.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.leads
  SET deleted_at = NULL,
      restored_by = v_uid,
      restored_at = pg_catalog.now()
  WHERE id = p_lead_id AND deleted_at IS NOT NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Lead not found or not archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_lead(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_lead(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_project(p_project_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rows integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to restore projects.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.projects
  SET deleted_at = NULL,
      restored_by = v_uid,
      restored_at = pg_catalog.now()
  WHERE id = p_project_id AND deleted_at IS NOT NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'Project not found or not archived.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_project(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_project(uuid) TO authenticated;

COMMIT;
