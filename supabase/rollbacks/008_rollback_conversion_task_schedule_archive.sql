-- Rollback for Migration 008 (PARTIALLY BLOCKED — REQUIRES PRE-008 private.can_read_project DEFINITION)
--
-- CRITICAL UNRESOLVED DEPENDENCY:
-- Migration 008 replaced private.can_read_project(pid uuid) to reference:
--   - public.projects.allocated_user_id
--   - public.projects.allocation_type
--   - public.projects.allocated_department
--   - public.projects.allocated_team_id
--   - public.team_members
--
-- The original pre-008 definition of private.can_read_project(pid uuid) resides in
-- frozen Migration 001 (001_initial_schema.sql), which is NOT tracked in this repository.
-- Per policy, no synthetic replacement function has been invented here.
--
-- DO NOT REMOVE the RAISE EXCEPTION guard below until the DB owner pastes the exact
-- authoritative pre-008 CREATE OR REPLACE FUNCTION private.can_read_project(pid uuid)
-- definition (preserving signature, SECURITY DEFINER, SET search_path TO '', and grants)
-- into the designated placeholder section immediately before the DROP statements.

BEGIN;

DO $$
BEGIN
  RAISE EXCEPTION
    'BLOCKED: 008 rollback requires restoring authoritative pre-008 private.can_read_project(pid uuid) before dropping dependent columns and tables. See header comments.';
END;
$$;

-- =============================================================================
-- STEP 1 (REQUIRED BEFORE STEP 2): Restore exact pre-008 function definition
-- Paste authoritative pre-008 definition of private.can_read_project(pid uuid) here.
-- Verify original LANGUAGE, STABLE/SECURITY DEFINER, SET search_path TO '', and grants.
-- =============================================================================

-- =============================================================================
-- STEP 2: Dependency-safe removal of Migration 008 RPCs, constraints, columns, and tables
-- =============================================================================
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
