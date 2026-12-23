-- Migration 007: Short and Unique Business Identifiers
-- Preserves all UUID primary keys, foreign keys, and RPC contracts.

BEGIN;

-- Ensure milestone notification trigger uses the verified column name (client_accepted).
CREATE OR REPLACE FUNCTION private.notify_milestone_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_owner uuid;
BEGIN
  SELECT p.lead_owner_id INTO v_owner FROM public.projects p WHERE p.id = NEW.project_id;
  IF TG_OP = 'INSERT' THEN
    PERFORM private.enqueue_notification(
      v_owner, auth.uid(), 'milestone_created', 'project', NEW.project_id,
      'Milestone Added', 'Milestone "' || NEW.title || '" added to project.', '/projects/' || NEW.project_id::text, NULL
    );
  ELSIF TG_OP = 'UPDATE' AND NEW.client_accepted IS DISTINCT FROM OLD.client_accepted THEN
    PERFORM private.enqueue_notification(
      v_owner, auth.uid(),
      CASE WHEN NEW.client_accepted THEN 'milestone_approved' ELSE 'milestone_revoked' END,
      'project', NEW.project_id,
      CASE WHEN NEW.client_accepted THEN 'Milestone QA Approved' ELSE 'Milestone QA Revoked' END,
      'Milestone "' || NEW.title || '" QA status updated.',
      '/projects/' || NEW.project_id::text,
      NULL
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.generate_short_code(p_prefix text, p_seed uuid, p_salt integer DEFAULT 0)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO ''
AS $$
DECLARE
  v_alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_hash bytea;
  v_out text := '';
  v_i integer;
  v_byte integer;
BEGIN
  v_hash := pg_catalog.sha256((p_seed::text || ':' || p_salt::text)::bytea);
  FOR v_i IN 0..5 LOOP
    v_byte := pg_catalog.get_byte(v_hash, v_i);
    v_out := v_out || pg_catalog.substr(v_alphabet, (v_byte % 32) + 1, 1);
  END LOOP;
  RETURN p_prefix || '-' || v_out;
END;
$$;

ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS short_code text;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS short_code text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS short_code text;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS short_code text;
ALTER TABLE public.milestones_qa ADD COLUMN IF NOT EXISTS short_code text;
ALTER TABLE public.leaves ADD COLUMN IF NOT EXISTS short_code text;
ALTER TABLE public.time_logs ADD COLUMN IF NOT EXISTS short_code text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS short_code text;

CREATE OR REPLACE FUNCTION private.assign_short_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_prefix text;
  v_salt integer := 0;
  v_candidate text;
  v_exists boolean;
BEGIN
  IF NEW.short_code IS NOT NULL AND pg_catalog.btrim(NEW.short_code) <> '' THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS NULL THEN
    NEW.id := gen_random_uuid();
  END IF;

  v_prefix := CASE TG_TABLE_NAME
    WHEN 'clients' THEN 'CLT'
    WHEN 'leads' THEN 'LED'
    WHEN 'projects' THEN 'PRJ'
    WHEN 'tasks' THEN 'TSK'
    WHEN 'milestones_qa' THEN 'MLS'
    WHEN 'leaves' THEN 'LV'
    WHEN 'time_logs' THEN 'TML'
    WHEN 'users' THEN 'USR'
    ELSE 'REC'
  END;

  LOOP
    v_candidate := private.generate_short_code(v_prefix, NEW.id, v_salt);
    EXECUTE pg_catalog.format(
      'SELECT EXISTS(SELECT 1 FROM public.%I WHERE short_code = $1)',
      TG_TABLE_NAME
    ) INTO v_exists USING v_candidate;
    EXIT WHEN NOT v_exists;
    v_salt := v_salt + 1;
  END LOOP;

  NEW.short_code := v_candidate;
  RETURN NEW;
END;
$$;

-- Backfill existing records deterministically
UPDATE public.clients SET short_code = private.generate_short_code('CLT', id, 0) WHERE short_code IS NULL;
UPDATE public.leads SET short_code = private.generate_short_code('LED', id, 0) WHERE short_code IS NULL;
UPDATE public.projects SET short_code = private.generate_short_code('PRJ', id, 0) WHERE short_code IS NULL;
UPDATE public.tasks SET short_code = private.generate_short_code('TSK', id, 0) WHERE short_code IS NULL;
UPDATE public.milestones_qa SET short_code = private.generate_short_code('MLS', id, 0) WHERE short_code IS NULL;
UPDATE public.leaves SET short_code = private.generate_short_code('LV', id, 0) WHERE short_code IS NULL;
UPDATE public.time_logs SET short_code = private.generate_short_code('TML', id, 0) WHERE short_code IS NULL;
UPDATE public.users SET short_code = private.generate_short_code('USR', id, 0) WHERE short_code IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_clients_short_code ON public.clients (short_code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_leads_short_code ON public.leads (short_code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_projects_short_code ON public.projects (short_code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tasks_short_code ON public.tasks (short_code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_milestones_qa_short_code ON public.milestones_qa (short_code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_leaves_short_code ON public.leaves (short_code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_time_logs_short_code ON public.time_logs (short_code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_short_code ON public.users (short_code);

DROP TRIGGER IF EXISTS trg_clients_short_code ON public.clients;
CREATE TRIGGER trg_clients_short_code BEFORE INSERT ON public.clients FOR EACH ROW EXECUTE FUNCTION private.assign_short_code();
DROP TRIGGER IF EXISTS trg_leads_short_code ON public.leads;
CREATE TRIGGER trg_leads_short_code BEFORE INSERT ON public.leads FOR EACH ROW EXECUTE FUNCTION private.assign_short_code();
DROP TRIGGER IF EXISTS trg_projects_short_code ON public.projects;
CREATE TRIGGER trg_projects_short_code BEFORE INSERT ON public.projects FOR EACH ROW EXECUTE FUNCTION private.assign_short_code();
DROP TRIGGER IF EXISTS trg_tasks_short_code ON public.tasks;
CREATE TRIGGER trg_tasks_short_code BEFORE INSERT ON public.tasks FOR EACH ROW EXECUTE FUNCTION private.assign_short_code();
DROP TRIGGER IF EXISTS trg_milestones_short_code ON public.milestones_qa;
CREATE TRIGGER trg_milestones_short_code BEFORE INSERT ON public.milestones_qa FOR EACH ROW EXECUTE FUNCTION private.assign_short_code();
DROP TRIGGER IF EXISTS trg_leaves_short_code ON public.leaves;
CREATE TRIGGER trg_leaves_short_code BEFORE INSERT ON public.leaves FOR EACH ROW EXECUTE FUNCTION private.assign_short_code();
DROP TRIGGER IF EXISTS trg_time_logs_short_code ON public.time_logs;
CREATE TRIGGER trg_time_logs_short_code BEFORE INSERT ON public.time_logs FOR EACH ROW EXECUTE FUNCTION private.assign_short_code();
DROP TRIGGER IF EXISTS trg_users_short_code ON public.users;
CREATE TRIGGER trg_users_short_code BEFORE INSERT ON public.users FOR EACH ROW EXECUTE FUNCTION private.assign_short_code();

COMMIT;
