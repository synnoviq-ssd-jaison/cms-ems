-- Migration 010: Authorized Read RPCs for Archived Clients, Leads, Projects, and Tasks

BEGIN;

CREATE OR REPLACE FUNCTION public.list_archived_clients()
RETURNS TABLE (
  id uuid,
  short_code text,
  company_name text,
  country text,
  primary_contact text,
  email text,
  phone text,
  owner_id uuid,
  deleted_at timestamptz,
  archived_by uuid,
  archived_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to view archived clients.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT c.id, c.short_code, c.company_name, c.country, c.primary_contact, c.email, c.phone,
         c.owner_id, c.deleted_at, c.archived_by, c.archived_at, c.created_at, c.updated_at
  FROM public.clients c
  WHERE c.deleted_at IS NOT NULL
  ORDER BY c.deleted_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_archived_clients() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_archived_clients() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_archived_leads()
RETURNS TABLE (
  id uuid,
  short_code text,
  client_id uuid,
  prospect_name text,
  country text,
  title text,
  source text,
  stage text,
  owner_id uuid,
  next_followup_at timestamptz,
  next_action text,
  outcome text,
  proposal_url text,
  proposal_version integer,
  deleted_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to view archived leads.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT l.id, l.short_code, l.client_id, l.prospect_name, l.country, l.title, l.source,
         l.stage::text, l.owner_id, l.next_followup_at, l.next_action, l.outcome, l.proposal_url,
         l.proposal_version, l.deleted_at, l.created_at, l.updated_at
  FROM public.leads l
  WHERE l.deleted_at IS NOT NULL
  ORDER BY l.deleted_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_archived_leads() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_archived_leads() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_archived_projects()
RETURNS TABLE (
  id uuid,
  short_code text,
  project_code text,
  client_id uuid,
  lead_id uuid,
  name text,
  scope_summary text,
  deliverables text,
  agreement_reference text,
  lead_owner_id uuid,
  allocation_type text,
  allocated_department text,
  allocated_team_id uuid,
  allocated_user_id uuid,
  start_date date,
  target_end date,
  end_date date,
  deadline date,
  status text,
  drive_folder_url text,
  deleted_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to view archived projects.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT p.id, p.short_code, p.project_code, p.client_id, p.lead_id, p.name, p.scope_summary,
         p.deliverables, p.agreement_reference, p.lead_owner_id, p.allocation_type,
         p.allocated_department, p.allocated_team_id, p.allocated_user_id, p.start_date,
         p.target_end, p.end_date, p.deadline, p.status::text, p.drive_folder_url, p.deleted_at,
         p.created_at, p.updated_at
  FROM public.projects p
  WHERE p.deleted_at IS NOT NULL
  ORDER BY p.deleted_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_archived_projects() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_archived_projects() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_archived_tasks()
RETURNS TABLE (
  id uuid,
  short_code text,
  project_id uuid,
  milestone_id uuid,
  assignee_id uuid,
  title text,
  dod_criteria text,
  priority text,
  est_hours numeric,
  status text,
  due_date date,
  start_at timestamptz,
  end_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = v_uid AND u.is_active = true AND u.role IN ('director', 'system_manager', 'dept_lead')
  ) THEN
    RAISE EXCEPTION 'Not authorized to view archived tasks.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT t.id, t.short_code, t.project_id, t.milestone_id, t.assignee_id, t.title, t.dod_criteria,
         t.priority::text, t.est_hours, t.status::text, t.due_date, t.start_at, t.end_at, t.deleted_at,
         t.created_at, t.updated_at
  FROM public.tasks t
  WHERE t.deleted_at IS NOT NULL
  ORDER BY t.deleted_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_archived_tasks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_archived_tasks() TO authenticated;

COMMIT;
