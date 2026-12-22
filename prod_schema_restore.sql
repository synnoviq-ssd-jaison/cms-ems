--
-- PostgreSQL database dump
--

\restrict lv3d9pweyf6Q95hGjsTsGWbO881aTzw5hJRdZodE4KKX6guDPIlmesWsRbDu0pX

-- Dumped from database version 17.12
-- Dumped by pg_dump version 18.4

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: private; Type: SCHEMA; Schema: -; Owner: postgres
--

CREATE SCHEMA IF NOT EXISTS private;


ALTER SCHEMA private OWNER TO postgres;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: pg_database_owner
--

CREATE SCHEMA IF NOT EXISTS public;


ALTER SCHEMA public OWNER TO pg_database_owner;

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: pg_database_owner
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: app_role; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.app_role AS ENUM (
    'director',
    'system_manager',
    'dept_lead',
    'employee'
);


ALTER TYPE public.app_role OWNER TO postgres;

--
-- Name: lead_stage; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.lead_stage AS ENUM (
    'new',
    'contacted',
    'proposal',
    'negotiation',
    'won',
    'lost'
);


ALTER TYPE public.lead_stage OWNER TO postgres;

--
-- Name: review_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.review_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);


ALTER TYPE public.review_status OWNER TO postgres;

--
-- Name: task_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.task_status AS ENUM (
    'todo',
    'in_progress',
    'blocked',
    'review',
    'done'
);


ALTER TYPE public.task_status OWNER TO postgres;

--
-- Name: audit_change(); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.audit_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE a jsonb; b jsonb; k uuid;
BEGIN
 a := CASE WHEN TG_OP='INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
 b := CASE WHEN TG_OP='DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW) END;
 k := coalesce(b->>'id',a->>'id',b->>'user_id',a->>'user_id')::uuid;
 IF TG_TABLE_NAME NOT IN ('employee_finance_meta','finance_contracts','finance_invoices','finance_expenses','commercial_submissions') THEN
  a := jsonb_strip_nulls(jsonb_build_object('status',a->'status','stage',a->'stage','role',a->'role','is_active',a->'is_active','deleted_at',a->'deleted_at','assignee_id',a->'assignee_id'));
  b := jsonb_strip_nulls(jsonb_build_object('status',b->'status','stage',b->'stage','role',b->'role','is_active',b->'is_active','deleted_at',b->'deleted_at','assignee_id',b->'assignee_id'));
 END IF;
 INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,before_after_json) VALUES(auth.uid(),TG_OP,TG_TABLE_NAME,k,jsonb_build_object('before',a,'after',b));
 RETURN NULL;
END; $$;


ALTER FUNCTION private.audit_change() OWNER TO postgres;

--
-- Name: can_assign_user(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.can_assign_user(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT coalesce(private.can_manage_user(target),false) AND EXISTS (SELECT 1 FROM public.users WHERE id=target AND is_active);
$$;


ALTER FUNCTION private.can_assign_user(target uuid) OWNER TO postgres;

--
-- Name: can_manage_project(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.can_manage_project(pid uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT EXISTS (SELECT 1 FROM public.projects p WHERE p.id=pid AND p.deleted_at IS NULL AND (private.is_ops() OR (private.role_of_me()='dept_lead' AND private.can_manage_user(p.lead_owner_id))));
$$;


ALTER FUNCTION private.can_manage_project(pid uuid) OWNER TO postgres;

--
-- Name: can_manage_user(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.can_manage_user(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT private.is_ops() OR (private.role_of_me()='dept_lead' AND EXISTS (
 SELECT 1 FROM public.users a JOIN public.users b ON a.department=b.department WHERE a.id=auth.uid() AND b.id=target));
$$;


ALTER FUNCTION private.can_manage_user(target uuid) OWNER TO postgres;

--
-- Name: can_read_lead(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.can_read_lead(lid uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT EXISTS (SELECT 1 FROM public.leads WHERE id=lid AND deleted_at IS NULL AND private.can_read_owner(owner_id));
$$;


ALTER FUNCTION private.can_read_lead(lid uuid) OWNER TO postgres;

--
-- Name: can_read_owner(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.can_read_owner(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT coalesce(private.can_manage_user(target) OR (private.role_of_me() IS NOT NULL AND target=auth.uid()),false);
$$;


ALTER FUNCTION private.can_read_owner(target uuid) OWNER TO postgres;

--
-- Name: can_read_project(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.can_read_project(pid uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT private.can_manage_project(pid) OR (private.role_of_me() IS NOT NULL AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id=pid AND p.deleted_at IS NULL AND (p.lead_owner_id=auth.uid() OR EXISTS (SELECT 1 FROM public.tasks t WHERE t.project_id=p.id AND t.assignee_id=auth.uid() AND t.deleted_at IS NULL))));
$$;


ALTER FUNCTION private.can_read_project(pid uuid) OWNER TO postgres;

--
-- Name: check_log_dates(); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.check_log_dates() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
 IF NEW.log_date > (now() AT TIME ZONE 'Asia/Kolkata')::date OR NEW.started_at > now() THEN RAISE EXCEPTION 'Future work log'; END IF;
 -- Only the trusted timer-stop update may use the 1 ms ordering allowance.
 IF NEW.ended_at > now() THEN
  IF TG_OP <> 'UPDATE' THEN RAISE EXCEPTION 'Future work log'; END IF;
  IF OLD.started_at IS DISTINCT FROM NEW.started_at OR NEW.ended_at IS DISTINCT FROM NEW.started_at + interval '1 millisecond' OR (OLD.ended_at IS NOT NULL AND OLD.ended_at IS DISTINCT FROM NEW.ended_at) THEN RAISE EXCEPTION 'Future work log'; END IF;
 END IF;
 RETURN NEW;
END; $$;


ALTER FUNCTION private.check_log_dates() OWNER TO postgres;

--
-- Name: check_task_links(); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.check_task_links() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF (TG_OP='INSERT' OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id) AND NOT EXISTS (SELECT 1 FROM public.users WHERE id=NEW.assignee_id AND is_active) THEN RAISE EXCEPTION 'Assignee must be active'; END IF;
 IF NEW.milestone_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.milestones_qa WHERE id=NEW.milestone_id AND project_id=NEW.project_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Invalid milestone'; END IF;
 IF NEW.blocked_by_task_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.tasks WHERE id=NEW.blocked_by_task_id AND project_id=NEW.project_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Invalid dependency'; END IF;
 RETURN NEW;
END; $$;


ALTER FUNCTION private.check_task_links() OWNER TO postgres;

--
-- Name: guard_lead_conversion(); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.guard_lead_conversion() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
 IF current_user IN ('authenticated','anon') AND NEW.stage='won' AND (TG_OP='INSERT' OR OLD.stage IS DISTINCT FROM NEW.stage) THEN RAISE EXCEPTION 'Use convert_lead RPC'; END IF;
 RETURN NEW;
END; $$;


ALTER FUNCTION private.guard_lead_conversion() OWNER TO postgres;

--
-- Name: handle_new_user(); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NEW.email IS NULL THEN RAISE EXCEPTION 'Email-based accounts only'; END IF;
 INSERT INTO public.users(id,email,full_name,department,role,is_active)
 VALUES(NEW.id,NEW.email,coalesce(nullif(btrim(NEW.raw_user_meta_data->>'full_name'),''),NEW.email),'Unassigned','employee',false)
 ON CONFLICT (id) DO NOTHING;
 RETURN NEW;
END; $$;


ALTER FUNCTION private.handle_new_user() OWNER TO postgres;

--
-- Name: is_director(); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.is_director() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT coalesce(private.role_of_me()='director',false);
$$;


ALTER FUNCTION private.is_director() OWNER TO postgres;

--
-- Name: is_ops(); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.is_ops() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT coalesce(private.role_of_me() IN ('director','system_manager'),false);
$$;


ALTER FUNCTION private.is_ops() OWNER TO postgres;

--
-- Name: manages_task(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.manages_task(tid uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT EXISTS (SELECT 1 FROM public.tasks WHERE id=tid AND deleted_at IS NULL AND private.can_manage_project(project_id) AND private.can_manage_user(assignee_id));
$$;


ALTER FUNCTION private.manages_task(tid uuid) OWNER TO postgres;

--
-- Name: owns_task(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.owns_task(tid uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT private.role_of_me() IS NOT NULL AND EXISTS (SELECT 1 FROM public.tasks WHERE id=tid AND assignee_id=auth.uid() AND deleted_at IS NULL);
$$;


ALTER FUNCTION private.owns_task(tid uuid) OWNER TO postgres;

--
-- Name: role_of_me(); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.role_of_me() RETURNS public.app_role
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
 SELECT role FROM public.users WHERE id=auth.uid() AND is_active;
$$;


ALTER FUNCTION private.role_of_me() OWNER TO postgres;

--
-- Name: touch_updated(); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.touch_updated() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END; $$;


ALTER FUNCTION private.touch_updated() OWNER TO postgres;

--
-- Name: archive_task(uuid); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.archive_task(p_task_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_rows integer := 0;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required.'
        USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.id = v_uid
        AND u.is_active = true
    ) THEN
        RAISE EXCEPTION 'Inactive or unknown user.'
        USING ERRCODE = '42501';
    END IF;

    UPDATE public.tasks
    SET deleted_at = pg_catalog.now()
    WHERE id = p_task_id
    AND deleted_at IS NULL
    AND private.manages_task(p_task_id);

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    IF v_rows <> 1 THEN
        RAISE EXCEPTION 'Not authorized or task unavailable.'
        USING ERRCODE = '42501';
    END IF;
END;
$$;


ALTER FUNCTION public.archive_task(p_task_id uuid) OWNER TO postgres;

--
-- Name: convert_lead(uuid, text, date); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.convert_lead(lead uuid, project_name text, target_date date) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE l public.leads%ROWTYPE; cid uuid; pid uuid;
BEGIN
 SELECT * INTO l FROM public.leads WHERE id=lead AND deleted_at IS NULL FOR UPDATE;
 IF NOT FOUND OR NOT coalesce(private.is_ops() OR (private.role_of_me()='dept_lead' AND private.can_manage_user(l.owner_id)),false) THEN RAISE EXCEPTION 'Forbidden or unavailable' USING ERRCODE='42501'; END IF;
 SELECT id INTO pid FROM public.projects WHERE lead_id=lead;
 IF FOUND THEN RETURN pid; END IF;
 IF target_date IS NULL OR target_date < (now() AT TIME ZONE 'Asia/Kolkata')::date THEN RAISE EXCEPTION 'Target date must be today or later' USING ERRCODE='22023'; END IF;
 IF project_name IS NULL OR btrim(project_name)='' THEN RAISE EXCEPTION 'Project name required' USING ERRCODE='22023'; END IF;
 cid:=l.client_id;
 IF cid IS NULL THEN
  SELECT id INTO cid FROM public.clients WHERE lower(company_name)=lower(l.prospect_name) AND deleted_at IS NULL;
  IF cid IS NULL THEN
   INSERT INTO public.clients(company_name,country,owner_id) VALUES(l.prospect_name,l.country,l.owner_id)
   ON CONFLICT (lower(company_name)) WHERE deleted_at IS NULL DO NOTHING RETURNING id INTO cid;
   IF cid IS NULL THEN
    SELECT id INTO cid FROM public.clients WHERE lower(company_name)=lower(l.prospect_name) AND deleted_at IS NULL;
   END IF;
  END IF;
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.clients WHERE id=cid AND deleted_at IS NULL AND private.can_read_owner(owner_id)) THEN RAISE EXCEPTION 'Client unavailable'; END IF;
 pid:=gen_random_uuid();
 INSERT INTO public.projects(id,project_code,client_id,lead_id,name,lead_owner_id,start_date,target_end) VALUES(pid,'PRJ-'||pid::text,cid,lead,project_name,l.owner_id,(now() AT TIME ZONE 'Asia/Kolkata')::date,target_date);
 INSERT INTO public.milestones_qa(project_id,title,planned_date) VALUES(pid,'Project kickoff',(now() AT TIME ZONE 'Asia/Kolkata')::date);
 INSERT INTO public.finance_contracts(project_id) VALUES(pid);
 UPDATE public.leads SET stage='won',client_id=cid WHERE id=lead;
 RETURN pid;
END; $$;


ALTER FUNCTION public.convert_lead(lead uuid, project_name text, target_date date) OWNER TO postgres;

--
-- Name: create_user_profile(uuid, text, text, numeric, boolean); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.create_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean DEFAULT true) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE address text;
BEGIN
 IF NOT private.is_director() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF target=auth.uid() OR profile_name IS NULL OR btrim(profile_name)='' OR profile_department IS NULL OR btrim(profile_department)='' OR capacity IS NULL OR capacity NOT BETWEEN 0 AND 24 OR active IS NULL THEN RAISE EXCEPTION 'Invalid profile' USING ERRCODE='22023'; END IF;
 SELECT email INTO address FROM auth.users WHERE id=target;
 IF address IS NULL THEN RAISE EXCEPTION 'Invite user through Auth first' USING ERRCODE='22023'; END IF;
 INSERT INTO public.users(id,email,full_name,department,daily_capacity_hrs,is_active)
 VALUES(target,address,btrim(profile_name),btrim(profile_department),capacity,active)
 ON CONFLICT (id) DO UPDATE SET email=EXCLUDED.email, full_name=EXCLUDED.full_name,
 department=EXCLUDED.department,daily_capacity_hrs=EXCLUDED.daily_capacity_hrs,is_active=EXCLUDED.is_active
 WHERE public.users.role='employee' AND NOT public.users.is_active AND public.users.department='Unassigned';
 IF NOT FOUND THEN RAISE EXCEPTION 'Profile already exists; use update_user_profile' USING ERRCODE='23505'; END IF;
END; $$;


ALTER FUNCTION public.create_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: commercial_submissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.commercial_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    submitter_id uuid DEFAULT auth.uid() NOT NULL,
    title text NOT NULL,
    status public.review_status DEFAULT 'pending'::public.review_status NOT NULL,
    saved_at timestamp with time zone DEFAULT now() NOT NULL,
    project_id uuid,
    evidence_url text,
    verified_amount numeric(14,2),
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    decision_note text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT commercial_submissions_title_check CHECK ((btrim(title) <> ''::text)),
    CONSTRAINT commercial_submissions_verified_amount_check CHECK ((verified_amount >= (0)::numeric))
);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN id SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN submitter_id SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN title SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN status SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN saved_at SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN project_id SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN evidence_url SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN verified_amount SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN reviewed_by SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN reviewed_at SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN decision_note SET (pg_attver=118130088);
ALTER TABLE ONLY public.commercial_submissions ALTER COLUMN updated_at SET (pg_attver=118252056);


ALTER TABLE public.commercial_submissions OWNER TO postgres;

--
-- Name: director_submissions(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.director_submissions() RETURNS SETOF public.commercial_submissions
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT private.is_director() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT * FROM public.commercial_submissions ORDER BY saved_at DESC;
END; $$;


ALTER FUNCTION public.director_submissions() OWNER TO postgres;

--
-- Name: review_commercial(uuid, public.review_status, numeric, uuid, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.review_commercial(submission uuid, decision public.review_status, amount numeric, project uuid, note text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT private.is_director() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF decision IS NULL OR decision='pending' OR (decision='approved' AND (amount IS NULL OR amount<0 OR project IS NULL)) THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 UPDATE public.commercial_submissions SET status=decision,verified_amount=CASE WHEN decision='approved' THEN amount END,project_id=project,decision_note=note,reviewed_by=auth.uid(),reviewed_at=now() WHERE id=submission AND status='pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'Submission unavailable'; END IF;
 -- Approval does not automatically recognize revenue; Director posts verified finance records separately.
END; $$;


ALTER FUNCTION public.review_commercial(submission uuid, decision public.review_status, amount numeric, project uuid, note text) OWNER TO postgres;

--
-- Name: review_leave(uuid, public.review_status); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.review_leave(leave_id uuid, decision public.review_status) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF decision IS NULL OR decision='pending' THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 UPDATE public.leaves SET status=decision,approved_by=auth.uid() WHERE id=leave_id AND private.can_manage_user(user_id) AND user_id<>auth.uid() AND status='pending' AND deleted_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden or unavailable' USING ERRCODE='42501'; END IF;
END; $$;


ALTER FUNCTION public.review_leave(leave_id uuid, decision public.review_status) OWNER TO postgres;

--
-- Name: set_user_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.set_user_role(target uuid, new_role public.app_role) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT private.is_director() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF target=auth.uid() THEN RAISE EXCEPTION 'Self role change prohibited'; END IF;
 UPDATE public.users SET role=new_role WHERE id=target;
 IF NOT FOUND THEN RAISE EXCEPTION 'User not found'; END IF;
END; $$;


ALTER FUNCTION public.set_user_role(target uuid, new_role public.app_role) OWNER TO postgres;

--
-- Name: stop_my_timer(uuid); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.stop_my_timer(log_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF private.role_of_me() IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 UPDATE public.time_logs SET ended_at=greatest(now(), started_at + interval '1 millisecond'),hours_spent=least(24.00,greatest(0.01,round((extract(epoch FROM (greatest(now(),started_at + interval '1 millisecond')-started_at))/3600)::numeric,2))) WHERE id=log_id AND user_id=auth.uid() AND started_at IS NOT NULL AND ended_at IS NULL AND deleted_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Timer unavailable'; END IF;
END; $$;


ALTER FUNCTION public.stop_my_timer(log_id uuid) OWNER TO postgres;

--
-- Name: update_my_task(uuid, public.task_status, text, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.update_my_task(task uuid, next_status public.task_status, note text, proof text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT private.owns_task(task) OR next_status IS NULL OR next_status NOT IN ('todo','in_progress','blocked','review') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 UPDATE public.tasks SET status=next_status,next_action=note,evidence_url=proof,is_blocker=(next_status='blocked'),blocker_reason=CASE WHEN next_status='blocked' THEN note ELSE blocker_reason END,blocker_raised_at=CASE WHEN next_status='blocked' AND NOT is_blocker THEN now() ELSE blocker_raised_at END WHERE id=task AND status<>'done';
 IF NOT FOUND THEN RAISE EXCEPTION 'Task unavailable'; END IF;
END; $$;


ALTER FUNCTION public.update_my_task(task uuid, next_status public.task_status, note text, proof text) OWNER TO postgres;

--
-- Name: update_user_profile(uuid, text, text, numeric, boolean); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.update_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NOT private.is_director() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF (target=auth.uid() AND active IS DISTINCT FROM true) OR profile_name IS NULL OR btrim(profile_name)='' OR profile_department IS NULL OR btrim(profile_department)='' OR capacity IS NULL OR capacity NOT BETWEEN 0 AND 24 OR active IS NULL THEN RAISE EXCEPTION 'Invalid profile' USING ERRCODE='22023'; END IF;
 UPDATE public.users SET full_name=btrim(profile_name),department=btrim(profile_department),daily_capacity_hrs=capacity,is_active=active WHERE id=target;
 IF NOT FOUND THEN RAISE EXCEPTION 'User not found'; END IF;
END; $$;


ALTER FUNCTION public.update_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean) OWNER TO postgres;

--
-- Name: verify_time_log(uuid); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.verify_time_log(log_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 UPDATE public.time_logs SET verified_by=auth.uid(),verified_at=now() WHERE id=log_id AND private.manages_task(task_id) AND user_id<>auth.uid() AND hours_spent IS NOT NULL AND deleted_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden or unavailable' USING ERRCODE='42501'; END IF;
END; $$;


ALTER FUNCTION public.verify_time_log(log_id uuid) OWNER TO postgres;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid,
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid,
    before_after_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    ip_hash text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET (pg_attver=118179632);
ALTER TABLE ONLY public.audit_logs ALTER COLUMN actor_id SET (pg_attver=118179632);
ALTER TABLE ONLY public.audit_logs ALTER COLUMN action SET (pg_attver=118179632);
ALTER TABLE ONLY public.audit_logs ALTER COLUMN entity_type SET (pg_attver=118179632);
ALTER TABLE ONLY public.audit_logs ALTER COLUMN entity_id SET (pg_attver=118179632);
ALTER TABLE ONLY public.audit_logs ALTER COLUMN before_after_json SET (pg_attver=118179632);
ALTER TABLE ONLY public.audit_logs ALTER COLUMN ip_hash SET (pg_attver=118179632);
ALTER TABLE ONLY public.audit_logs ALTER COLUMN created_at SET (pg_attver=118179632);


ALTER TABLE public.audit_logs OWNER TO postgres;

--
-- Name: clients; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.clients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_name text NOT NULL,
    country text,
    primary_contact text,
    email text,
    owner_id uuid NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT clients_company_name_check CHECK ((btrim(company_name) <> ''::text))
);
ALTER TABLE ONLY public.clients ALTER COLUMN id SET (pg_attver=117618384);
ALTER TABLE ONLY public.clients ALTER COLUMN company_name SET (pg_attver=117618384);
ALTER TABLE ONLY public.clients ALTER COLUMN country SET (pg_attver=117618384);
ALTER TABLE ONLY public.clients ALTER COLUMN primary_contact SET (pg_attver=117618384);
ALTER TABLE ONLY public.clients ALTER COLUMN email SET (pg_attver=117618384);
ALTER TABLE ONLY public.clients ALTER COLUMN owner_id SET (pg_attver=117618384);
ALTER TABLE ONLY public.clients ALTER COLUMN deleted_at SET (pg_attver=117618384);
ALTER TABLE ONLY public.clients ALTER COLUMN created_at SET (pg_attver=118200632);
ALTER TABLE ONLY public.clients ALTER COLUMN updated_at SET (pg_attver=118203280);


ALTER TABLE public.clients OWNER TO postgres;

--
-- Name: employee_finance_meta; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.employee_finance_meta (
    user_id uuid NOT NULL,
    hourly_cost_rate numeric(14,2) NOT NULL,
    currency character(3) DEFAULT 'INR'::bpchar NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT employee_finance_meta_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT employee_finance_meta_hourly_cost_rate_check CHECK ((hourly_cost_rate >= (0)::numeric))
);
ALTER TABLE ONLY public.employee_finance_meta ALTER COLUMN user_id SET (pg_attver=117588064);
ALTER TABLE ONLY public.employee_finance_meta ALTER COLUMN hourly_cost_rate SET (pg_attver=117588064);
ALTER TABLE ONLY public.employee_finance_meta ALTER COLUMN currency SET (pg_attver=117588064);
ALTER TABLE ONLY public.employee_finance_meta ALTER COLUMN updated_by SET (pg_attver=117588064);
ALTER TABLE ONLY public.employee_finance_meta ALTER COLUMN updated_at SET (pg_attver=117588064);


ALTER TABLE public.employee_finance_meta OWNER TO postgres;

--
-- Name: finance_contracts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.finance_contracts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    contract_val numeric(14,2),
    currency character(3) DEFAULT 'INR'::bpchar NOT NULL,
    verified_at timestamp with time zone,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT finance_contracts_contract_val_check CHECK ((contract_val >= (0)::numeric)),
    CONSTRAINT finance_contracts_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text))
);
ALTER TABLE ONLY public.finance_contracts ALTER COLUMN id SET (pg_attver=118006456);
ALTER TABLE ONLY public.finance_contracts ALTER COLUMN project_id SET (pg_attver=118006456);
ALTER TABLE ONLY public.finance_contracts ALTER COLUMN contract_val SET (pg_attver=118006456);
ALTER TABLE ONLY public.finance_contracts ALTER COLUMN currency SET (pg_attver=118006456);
ALTER TABLE ONLY public.finance_contracts ALTER COLUMN verified_at SET (pg_attver=118006456);
ALTER TABLE ONLY public.finance_contracts ALTER COLUMN deleted_at SET (pg_attver=118006456);
ALTER TABLE ONLY public.finance_contracts ALTER COLUMN created_at SET (pg_attver=118237416);
ALTER TABLE ONLY public.finance_contracts ALTER COLUMN updated_at SET (pg_attver=118240048);


ALTER TABLE public.finance_contracts OWNER TO postgres;

--
-- Name: finance_expenses; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.finance_expenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid,
    category text NOT NULL,
    amount numeric(14,2) NOT NULL,
    currency character(3) DEFAULT 'INR'::bpchar NOT NULL,
    expense_date date NOT NULL,
    note text,
    is_direct boolean DEFAULT true NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT finance_expenses_amount_check CHECK ((amount >= (0)::numeric)),
    CONSTRAINT finance_expenses_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text))
);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN id SET (pg_attver=118095232);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN project_id SET (pg_attver=118095232);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN category SET (pg_attver=118095232);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN amount SET (pg_attver=118095232);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN currency SET (pg_attver=118095232);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN expense_date SET (pg_attver=118095232);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN note SET (pg_attver=118095232);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN is_direct SET (pg_attver=118095232);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN deleted_at SET (pg_attver=118095232);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN created_at SET (pg_attver=118247264);
ALTER TABLE ONLY public.finance_expenses ALTER COLUMN updated_at SET (pg_attver=118249896);


ALTER TABLE public.finance_expenses OWNER TO postgres;

--
-- Name: finance_invoices; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.finance_invoices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    inv_no text NOT NULL,
    billed_amt numeric(14,2) NOT NULL,
    paid_amt numeric(14,2) DEFAULT 0 NOT NULL,
    refund_amt numeric(14,2) DEFAULT 0 NOT NULL,
    currency character(3) DEFAULT 'INR'::bpchar NOT NULL,
    issued_date date DEFAULT CURRENT_DATE NOT NULL,
    due_date date NOT NULL,
    paid_date date,
    proof_url text,
    status text DEFAULT 'draft'::text NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT finance_invoices_billed_amt_check CHECK ((billed_amt >= (0)::numeric)),
    CONSTRAINT finance_invoices_check CHECK (((refund_amt >= (0)::numeric) AND (refund_amt <= paid_amt))),
    CONSTRAINT finance_invoices_check1 CHECK ((due_date >= issued_date)),
    CONSTRAINT finance_invoices_check2 CHECK (((paid_amt - refund_amt) <= billed_amt)),
    CONSTRAINT finance_invoices_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT finance_invoices_paid_amt_check CHECK ((paid_amt >= (0)::numeric)),
    CONSTRAINT finance_invoices_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'issued'::text, 'partial'::text, 'paid'::text, 'void'::text])))
);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN id SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN project_id SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN inv_no SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN billed_amt SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN paid_amt SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN refund_amt SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN currency SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN issued_date SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN due_date SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN paid_date SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN proof_url SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN status SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN deleted_at SET (pg_attver=118033728);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN created_at SET (pg_attver=118242472);
ALTER TABLE ONLY public.finance_invoices ALTER COLUMN updated_at SET (pg_attver=118245128);


ALTER TABLE public.finance_invoices OWNER TO postgres;

--
-- Name: lead_activities; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.lead_activities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    lead_id uuid NOT NULL,
    actor_id uuid DEFAULT auth.uid() NOT NULL,
    channel text NOT NULL,
    summary text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT lead_activities_channel_check CHECK ((channel = ANY (ARRAY['call'::text, 'email'::text, 'meeting'::text, 'note'::text])))
);
ALTER TABLE ONLY public.lead_activities ALTER COLUMN id SET (pg_attver=117696296);
ALTER TABLE ONLY public.lead_activities ALTER COLUMN lead_id SET (pg_attver=117696296);
ALTER TABLE ONLY public.lead_activities ALTER COLUMN actor_id SET (pg_attver=117696296);
ALTER TABLE ONLY public.lead_activities ALTER COLUMN channel SET (pg_attver=117696296);
ALTER TABLE ONLY public.lead_activities ALTER COLUMN summary SET (pg_attver=117696296);
ALTER TABLE ONLY public.lead_activities ALTER COLUMN created_at SET (pg_attver=117696296);
ALTER TABLE ONLY public.lead_activities ALTER COLUMN updated_at SET (pg_attver=118210168);


ALTER TABLE public.lead_activities OWNER TO postgres;

--
-- Name: leads; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.leads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id uuid,
    prospect_name text NOT NULL,
    country text,
    title text NOT NULL,
    source text,
    stage public.lead_stage DEFAULT 'new'::public.lead_stage NOT NULL,
    owner_id uuid NOT NULL,
    next_followup_at timestamp with time zone,
    next_action text,
    outcome text,
    proposal_url text,
    proposal_version integer DEFAULT 1 NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT leads_proposal_version_check CHECK ((proposal_version > 0))
);
ALTER TABLE ONLY public.leads ALTER COLUMN id SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN client_id SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN prospect_name SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN country SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN title SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN source SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN stage SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN owner_id SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN next_followup_at SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN next_action SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN outcome SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN proposal_url SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN proposal_version SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN deleted_at SET (pg_attver=117651144);
ALTER TABLE ONLY public.leads ALTER COLUMN created_at SET (pg_attver=118205416);
ALTER TABLE ONLY public.leads ALTER COLUMN updated_at SET (pg_attver=118208040);


ALTER TABLE public.leads OWNER TO postgres;

--
-- Name: leaves; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.leaves (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid DEFAULT auth.uid() NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    leave_type text NOT NULL,
    status public.review_status DEFAULT 'pending'::public.review_status NOT NULL,
    approved_by uuid,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT leaves_check CHECK ((end_date >= start_date))
);
ALTER TABLE ONLY public.leaves ALTER COLUMN id SET (pg_attver=117964656);
ALTER TABLE ONLY public.leaves ALTER COLUMN user_id SET (pg_attver=117964656);
ALTER TABLE ONLY public.leaves ALTER COLUMN start_date SET (pg_attver=117964656);
ALTER TABLE ONLY public.leaves ALTER COLUMN end_date SET (pg_attver=117964656);
ALTER TABLE ONLY public.leaves ALTER COLUMN leave_type SET (pg_attver=117964656);
ALTER TABLE ONLY public.leaves ALTER COLUMN status SET (pg_attver=117964656);
ALTER TABLE ONLY public.leaves ALTER COLUMN approved_by SET (pg_attver=117964656);
ALTER TABLE ONLY public.leaves ALTER COLUMN deleted_at SET (pg_attver=117964656);
ALTER TABLE ONLY public.leaves ALTER COLUMN created_at SET (pg_attver=118232632);
ALTER TABLE ONLY public.leaves ALTER COLUMN updated_at SET (pg_attver=118235280);


ALTER TABLE public.leaves OWNER TO postgres;

--
-- Name: milestones_qa; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.milestones_qa (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    title text NOT NULL,
    planned_date date NOT NULL,
    actual_date date,
    qa_checklist_json jsonb DEFAULT '[]'::jsonb NOT NULL,
    defect_severity text DEFAULT 'none'::text NOT NULL,
    test_evidence_url text,
    completed_deliverables text,
    handover_url text,
    client_accepted boolean DEFAULT false NOT NULL,
    signoff_by uuid,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT milestones_qa_defect_severity_check CHECK ((defect_severity = ANY (ARRAY['none'::text, 'low'::text, 'med'::text, 'high'::text, 'critical'::text]))),
    CONSTRAINT milestones_qa_qa_checklist_json_check CHECK ((jsonb_typeof(qa_checklist_json) = 'array'::text))
);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN id SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN project_id SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN title SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN planned_date SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN actual_date SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN qa_checklist_json SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN defect_severity SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN test_evidence_url SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN completed_deliverables SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN handover_url SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN client_accepted SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN signoff_by SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN deleted_at SET (pg_attver=117792488);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN created_at SET (pg_attver=118217584);
ALTER TABLE ONLY public.milestones_qa ALTER COLUMN updated_at SET (pg_attver=118220240);


ALTER TABLE public.milestones_qa OWNER TO postgres;

--
-- Name: projects; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_code text NOT NULL,
    client_id uuid NOT NULL,
    lead_id uuid,
    name text NOT NULL,
    scope_summary text,
    deliverables text,
    agreement_reference text,
    lead_owner_id uuid NOT NULL,
    start_date date,
    target_end date,
    status text DEFAULT 'planned'::text NOT NULL,
    drive_folder_url text,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT projects_check CHECK ((target_end >= start_date)),
    CONSTRAINT projects_status_check CHECK ((status = ANY (ARRAY['planned'::text, 'active'::text, 'qa'::text, 'completed'::text, 'on_hold'::text])))
);
ALTER TABLE ONLY public.projects ALTER COLUMN id SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN project_code SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN client_id SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN lead_id SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN name SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN scope_summary SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN deliverables SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN agreement_reference SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN lead_owner_id SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN start_date SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN target_end SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN status SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN drive_folder_url SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN deleted_at SET (pg_attver=117735328);
ALTER TABLE ONLY public.projects ALTER COLUMN created_at SET (pg_attver=118212824);
ALTER TABLE ONLY public.projects ALTER COLUMN updated_at SET (pg_attver=118215448);


ALTER TABLE public.projects OWNER TO postgres;

--
-- Name: tasks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    milestone_id uuid,
    assignee_id uuid NOT NULL,
    title text NOT NULL,
    dod_criteria text NOT NULL,
    priority text DEFAULT 'med'::text NOT NULL,
    est_hours numeric(6,2) NOT NULL,
    status public.task_status DEFAULT 'todo'::public.task_status NOT NULL,
    due_date date NOT NULL,
    blocked_by_task_id uuid,
    is_blocker boolean DEFAULT false NOT NULL,
    blocker_reason text,
    blocker_impact text,
    blocker_raised_at timestamp with time zone,
    blocker_target_at timestamp with time zone,
    blocker_resolved_at timestamp with time zone,
    blocker_resolution text,
    is_revision boolean DEFAULT false NOT NULL,
    feedback_source text,
    feedback_date date,
    feedback_type text,
    feedback_scope_impact text,
    revision_approval public.review_status DEFAULT 'pending'::public.review_status NOT NULL,
    evidence_url text,
    next_action text,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT tasks_check CHECK ((blocked_by_task_id IS DISTINCT FROM id)),
    CONSTRAINT tasks_est_hours_check CHECK ((est_hours > (0)::numeric)),
    CONSTRAINT tasks_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'med'::text, 'high'::text, 'urgent'::text])))
);
ALTER TABLE ONLY public.tasks ALTER COLUMN id SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN project_id SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN milestone_id SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN assignee_id SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN title SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN dod_criteria SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN priority SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN est_hours SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN status SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN due_date SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN blocked_by_task_id SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN is_blocker SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN blocker_reason SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN blocker_impact SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN blocker_raised_at SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN blocker_target_at SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN blocker_resolved_at SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN blocker_resolution SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN is_revision SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN feedback_source SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN feedback_date SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN feedback_type SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN feedback_scope_impact SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN revision_approval SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN evidence_url SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN next_action SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN deleted_at SET (pg_attver=117834584);
ALTER TABLE ONLY public.tasks ALTER COLUMN created_at SET (pg_attver=118222376);
ALTER TABLE ONLY public.tasks ALTER COLUMN updated_at SET (pg_attver=118225000);


ALTER TABLE public.tasks OWNER TO postgres;

--
-- Name: time_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.time_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    task_id uuid NOT NULL,
    user_id uuid DEFAULT auth.uid() NOT NULL,
    log_date date DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata'::text))::date NOT NULL,
    hours_spent numeric(6,2),
    started_at timestamp with time zone,
    ended_at timestamp with time zone,
    is_billable boolean DEFAULT true NOT NULL,
    work_note text,
    evidence_url text,
    verified_by uuid,
    verified_at timestamp with time zone,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT time_logs_check CHECK (((ended_at IS NULL) OR ((started_at IS NOT NULL) AND (ended_at > started_at)))),
    CONSTRAINT time_logs_check1 CHECK ((((started_at IS NOT NULL) AND (ended_at IS NULL) AND (hours_spent IS NULL)) OR ((hours_spent IS NOT NULL) AND ((started_at IS NULL) OR (ended_at IS NOT NULL))))),
    CONSTRAINT time_logs_hours_spent_check CHECK (((hours_spent > (0)::numeric) AND (hours_spent <= (24)::numeric)))
);
ALTER TABLE ONLY public.time_logs ALTER COLUMN id SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN task_id SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN user_id SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN log_date SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN hours_spent SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN started_at SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN ended_at SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN is_billable SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN work_note SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN evidence_url SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN verified_by SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN verified_at SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN deleted_at SET (pg_attver=117902688);
ALTER TABLE ONLY public.time_logs ALTER COLUMN created_at SET (pg_attver=118227160);
ALTER TABLE ONLY public.time_logs ALTER COLUMN updated_at SET (pg_attver=118229784);


ALTER TABLE public.time_logs OWNER TO postgres;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id uuid NOT NULL,
    email text NOT NULL,
    full_name text NOT NULL,
    role public.app_role DEFAULT 'employee'::public.app_role NOT NULL,
    department text NOT NULL,
    daily_capacity_hrs numeric(4,2) DEFAULT 8 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT users_daily_capacity_hrs_check CHECK (((daily_capacity_hrs >= (0)::numeric) AND (daily_capacity_hrs <= (24)::numeric)))
);
ALTER TABLE ONLY public.users ALTER COLUMN id SET (pg_attver=117513760);
ALTER TABLE ONLY public.users ALTER COLUMN email SET (pg_attver=117513760);
ALTER TABLE ONLY public.users ALTER COLUMN full_name SET (pg_attver=117513760);
ALTER TABLE ONLY public.users ALTER COLUMN role SET (pg_attver=117513760);
ALTER TABLE ONLY public.users ALTER COLUMN department SET (pg_attver=117513760);
ALTER TABLE ONLY public.users ALTER COLUMN daily_capacity_hrs SET (pg_attver=117513760);
ALTER TABLE ONLY public.users ALTER COLUMN is_active SET (pg_attver=117513760);
ALTER TABLE ONLY public.users ALTER COLUMN created_at SET (pg_attver=117513760);
ALTER TABLE ONLY public.users ALTER COLUMN updated_at SET (pg_attver=117513760);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: clients clients_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_pkey PRIMARY KEY (id);


--
-- Name: commercial_submissions commercial_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.commercial_submissions
    ADD CONSTRAINT commercial_submissions_pkey PRIMARY KEY (id);


--
-- Name: employee_finance_meta employee_finance_meta_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.employee_finance_meta
    ADD CONSTRAINT employee_finance_meta_pkey PRIMARY KEY (user_id);


--
-- Name: finance_contracts finance_contracts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.finance_contracts
    ADD CONSTRAINT finance_contracts_pkey PRIMARY KEY (id);


--
-- Name: finance_contracts finance_contracts_project_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.finance_contracts
    ADD CONSTRAINT finance_contracts_project_id_key UNIQUE (project_id);


--
-- Name: finance_expenses finance_expenses_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.finance_expenses
    ADD CONSTRAINT finance_expenses_pkey PRIMARY KEY (id);


--
-- Name: finance_invoices finance_invoices_inv_no_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.finance_invoices
    ADD CONSTRAINT finance_invoices_inv_no_key UNIQUE (inv_no);


--
-- Name: finance_invoices finance_invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.finance_invoices
    ADD CONSTRAINT finance_invoices_pkey PRIMARY KEY (id);


--
-- Name: lead_activities lead_activities_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.lead_activities
    ADD CONSTRAINT lead_activities_pkey PRIMARY KEY (id);


--
-- Name: leads leads_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_pkey PRIMARY KEY (id);


--
-- Name: leaves leaves_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leaves
    ADD CONSTRAINT leaves_pkey PRIMARY KEY (id);


--
-- Name: milestones_qa milestones_qa_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.milestones_qa
    ADD CONSTRAINT milestones_qa_pkey PRIMARY KEY (id);


--
-- Name: projects projects_lead_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_lead_id_key UNIQUE (lead_id);


--
-- Name: projects projects_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);


--
-- Name: projects projects_project_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_project_code_key UNIQUE (project_code);


--
-- Name: tasks tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);


--
-- Name: time_logs time_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.time_logs
    ADD CONSTRAINT time_logs_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: activities_lead; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX activities_lead ON public.lead_activities USING btree (lead_id, created_at DESC);


--
-- Name: audit_entity; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX audit_entity ON public.audit_logs USING btree (entity_type, entity_id, created_at);


--
-- Name: clients_name_unique; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX clients_name_unique ON public.clients USING btree (lower(company_name)) WHERE (deleted_at IS NULL);


--
-- Name: clients_owner; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX clients_owner ON public.clients USING btree (owner_id);


--
-- Name: expenses_project_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX expenses_project_date ON public.finance_expenses USING btree (project_id, expense_date);


--
-- Name: invoices_project_due; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX invoices_project_due ON public.finance_invoices USING btree (project_id, due_date);


--
-- Name: leads_client; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX leads_client ON public.leads USING btree (client_id);


--
-- Name: leads_followup; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX leads_followup ON public.leads USING btree (stage, next_followup_at);


--
-- Name: leads_owner_stage; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX leads_owner_stage ON public.leads USING btree (owner_id, stage, next_followup_at);


--
-- Name: leaves_user_dates; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX leaves_user_dates ON public.leaves USING btree (user_id, start_date, end_date);


--
-- Name: logs_task; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX logs_task ON public.time_logs USING btree (task_id);


--
-- Name: logs_user_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX logs_user_date ON public.time_logs USING btree (user_id, log_date);


--
-- Name: milestones_project; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX milestones_project ON public.milestones_qa USING btree (project_id, planned_date);


--
-- Name: one_open_timer; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX one_open_timer ON public.time_logs USING btree (user_id) WHERE ((started_at IS NOT NULL) AND (ended_at IS NULL) AND (deleted_at IS NULL));


--
-- Name: projects_client; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX projects_client ON public.projects USING btree (client_id);


--
-- Name: projects_owner; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX projects_owner ON public.projects USING btree (lead_owner_id, status);


--
-- Name: submissions_owner; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX submissions_owner ON public.commercial_submissions USING btree (submitter_id, saved_at);


--
-- Name: tasks_assignee; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tasks_assignee ON public.tasks USING btree (assignee_id, status, due_date);


--
-- Name: tasks_blocker; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tasks_blocker ON public.tasks USING btree (is_blocker, blocker_raised_at);


--
-- Name: tasks_dependency; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tasks_dependency ON public.tasks USING btree (blocked_by_task_id);


--
-- Name: tasks_milestone; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tasks_milestone ON public.tasks USING btree (milestone_id);


--
-- Name: tasks_project; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX tasks_project ON public.tasks USING btree (project_id);


--
-- Name: users_department_role; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX users_department_role ON public.users USING btree (department, role);


--
-- Name: clients audit_clients; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_clients AFTER INSERT OR DELETE OR UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: commercial_submissions audit_commercial_submissions; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_commercial_submissions AFTER INSERT OR DELETE OR UPDATE ON public.commercial_submissions FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: employee_finance_meta audit_employee_finance_meta; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_employee_finance_meta AFTER INSERT OR DELETE OR UPDATE ON public.employee_finance_meta FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: finance_contracts audit_finance_contracts; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_finance_contracts AFTER INSERT OR DELETE OR UPDATE ON public.finance_contracts FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: finance_expenses audit_finance_expenses; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_finance_expenses AFTER INSERT OR DELETE OR UPDATE ON public.finance_expenses FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: finance_invoices audit_finance_invoices; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_finance_invoices AFTER INSERT OR DELETE OR UPDATE ON public.finance_invoices FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: lead_activities audit_lead_activities; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_lead_activities AFTER INSERT OR DELETE OR UPDATE ON public.lead_activities FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: leads audit_leads; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_leads AFTER INSERT OR DELETE OR UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: leaves audit_leaves; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_leaves AFTER INSERT OR DELETE OR UPDATE ON public.leaves FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: milestones_qa audit_milestones_qa; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_milestones_qa AFTER INSERT OR DELETE OR UPDATE ON public.milestones_qa FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: projects audit_projects; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_projects AFTER INSERT OR DELETE OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: tasks audit_tasks; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_tasks AFTER INSERT OR DELETE OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: time_logs audit_time_logs; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_time_logs AFTER INSERT OR DELETE OR UPDATE ON public.time_logs FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: users audit_users; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER audit_users AFTER INSERT OR DELETE OR UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION private.audit_change();


--
-- Name: time_logs check_log_dates; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER check_log_dates BEFORE INSERT OR UPDATE ON public.time_logs FOR EACH ROW EXECUTE FUNCTION private.check_log_dates();


--
-- Name: tasks check_task_links; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER check_task_links BEFORE INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION private.check_task_links();


--
-- Name: leads guard_lead_conversion; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER guard_lead_conversion BEFORE INSERT OR UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION private.guard_lead_conversion();


--
-- Name: clients touch_clients; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_clients BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: commercial_submissions touch_commercial_submissions; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_commercial_submissions BEFORE UPDATE ON public.commercial_submissions FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: employee_finance_meta touch_employee_finance_meta; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_employee_finance_meta BEFORE UPDATE ON public.employee_finance_meta FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: finance_contracts touch_finance_contracts; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_finance_contracts BEFORE UPDATE ON public.finance_contracts FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: finance_expenses touch_finance_expenses; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_finance_expenses BEFORE UPDATE ON public.finance_expenses FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: finance_invoices touch_finance_invoices; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_finance_invoices BEFORE UPDATE ON public.finance_invoices FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: lead_activities touch_lead_activities; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_lead_activities BEFORE UPDATE ON public.lead_activities FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: leads touch_leads; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_leads BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: leaves touch_leaves; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_leaves BEFORE UPDATE ON public.leaves FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: milestones_qa touch_milestones_qa; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_milestones_qa BEFORE UPDATE ON public.milestones_qa FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: projects touch_projects; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_projects BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: tasks touch_tasks; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_tasks BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: time_logs touch_time_logs; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_time_logs BEFORE UPDATE ON public.time_logs FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: users touch_users; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER touch_users BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION private.touch_updated();


--
-- Name: clients clients_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: commercial_submissions commercial_submissions_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.commercial_submissions
    ADD CONSTRAINT commercial_submissions_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: commercial_submissions commercial_submissions_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.commercial_submissions
    ADD CONSTRAINT commercial_submissions_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id);


--
-- Name: commercial_submissions commercial_submissions_submitter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.commercial_submissions
    ADD CONSTRAINT commercial_submissions_submitter_id_fkey FOREIGN KEY (submitter_id) REFERENCES public.users(id);


--
-- Name: employee_finance_meta employee_finance_meta_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.employee_finance_meta
    ADD CONSTRAINT employee_finance_meta_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id);


--
-- Name: employee_finance_meta employee_finance_meta_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.employee_finance_meta
    ADD CONSTRAINT employee_finance_meta_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: finance_contracts finance_contracts_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.finance_contracts
    ADD CONSTRAINT finance_contracts_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: finance_expenses finance_expenses_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.finance_expenses
    ADD CONSTRAINT finance_expenses_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: finance_invoices finance_invoices_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.finance_invoices
    ADD CONSTRAINT finance_invoices_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: lead_activities lead_activities_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.lead_activities
    ADD CONSTRAINT lead_activities_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: lead_activities lead_activities_lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.lead_activities
    ADD CONSTRAINT lead_activities_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id);


--
-- Name: leads leads_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id);


--
-- Name: leads leads_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: leaves leaves_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leaves
    ADD CONSTRAINT leaves_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.users(id);


--
-- Name: leaves leaves_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.leaves
    ADD CONSTRAINT leaves_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: milestones_qa milestones_qa_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.milestones_qa
    ADD CONSTRAINT milestones_qa_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: milestones_qa milestones_qa_signoff_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.milestones_qa
    ADD CONSTRAINT milestones_qa_signoff_by_fkey FOREIGN KEY (signoff_by) REFERENCES public.users(id);


--
-- Name: projects projects_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id);


--
-- Name: projects projects_lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id);


--
-- Name: projects projects_lead_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_lead_owner_id_fkey FOREIGN KEY (lead_owner_id) REFERENCES public.users(id);


--
-- Name: tasks tasks_assignee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_assignee_id_fkey FOREIGN KEY (assignee_id) REFERENCES public.users(id);


--
-- Name: tasks tasks_blocked_by_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_blocked_by_task_id_fkey FOREIGN KEY (blocked_by_task_id) REFERENCES public.tasks(id);


--
-- Name: tasks tasks_milestone_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_milestone_id_fkey FOREIGN KEY (milestone_id) REFERENCES public.milestones_qa(id);


--
-- Name: tasks tasks_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: time_logs time_logs_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.time_logs
    ADD CONSTRAINT time_logs_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id);


--
-- Name: time_logs time_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.time_logs
    ADD CONSTRAINT time_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: time_logs time_logs_verified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.time_logs
    ADD CONSTRAINT time_logs_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.users(id);


--
-- Name: users users_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id);


--
-- Name: lead_activities activity_add; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY activity_add ON public.lead_activities FOR INSERT TO authenticated WITH CHECK (((actor_id = auth.uid()) AND private.can_read_lead(lead_id)));


--
-- Name: lead_activities activity_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY activity_read ON public.lead_activities FOR SELECT TO authenticated USING (private.can_read_lead(lead_id));


--
-- Name: audit_logs; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_logs audit_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY audit_read ON public.audit_logs FOR SELECT TO authenticated USING ((private.is_director() OR ((private.role_of_me() = 'system_manager'::public.app_role) AND (entity_type <> ALL (ARRAY['employee_finance_meta'::text, 'finance_contracts'::text, 'finance_invoices'::text, 'finance_expenses'::text, 'commercial_submissions'::text])))));


--
-- Name: clients; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

--
-- Name: commercial_submissions; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.commercial_submissions ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_finance_meta director_only; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY director_only ON public.employee_finance_meta TO authenticated USING (private.is_director()) WITH CHECK (private.is_director());


--
-- Name: finance_contracts director_only; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY director_only ON public.finance_contracts TO authenticated USING (private.is_director()) WITH CHECK (private.is_director());


--
-- Name: finance_expenses director_only; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY director_only ON public.finance_expenses TO authenticated USING (private.is_director()) WITH CHECK (private.is_director());


--
-- Name: finance_invoices director_only; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY director_only ON public.finance_invoices TO authenticated USING (private.is_director()) WITH CHECK (private.is_director());


--
-- Name: employee_finance_meta; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.employee_finance_meta ENABLE ROW LEVEL SECURITY;

--
-- Name: finance_contracts; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.finance_contracts ENABLE ROW LEVEL SECURITY;

--
-- Name: finance_expenses; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.finance_expenses ENABLE ROW LEVEL SECURITY;

--
-- Name: finance_invoices; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.finance_invoices ENABLE ROW LEVEL SECURITY;

--
-- Name: lead_activities; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.lead_activities ENABLE ROW LEVEL SECURITY;

--
-- Name: leads; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

--
-- Name: leaves leave_add; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY leave_add ON public.leaves FOR INSERT TO authenticated WITH CHECK (((private.role_of_me() IS NOT NULL) AND (user_id = auth.uid()) AND (status = 'pending'::public.review_status) AND (approved_by IS NULL)));


--
-- Name: leaves leave_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY leave_read ON public.leaves FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND private.can_read_owner(user_id)));


--
-- Name: leaves; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.leaves ENABLE ROW LEVEL SECURITY;

--
-- Name: time_logs log_add; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY log_add ON public.time_logs FOR INSERT TO authenticated WITH CHECK ((private.owns_task(task_id) AND (user_id = auth.uid()) AND (verified_by IS NULL) AND (verified_at IS NULL) AND (log_date <= ((now() AT TIME ZONE 'Asia/Kolkata'::text))::date)));


--
-- Name: time_logs log_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY log_read ON public.time_logs FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND (private.manages_task(task_id) OR ((private.role_of_me() IS NOT NULL) AND (user_id = auth.uid())))));


--
-- Name: milestones_qa milestone_add; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY milestone_add ON public.milestones_qa FOR INSERT TO authenticated WITH CHECK (private.can_manage_project(project_id));


--
-- Name: milestones_qa milestone_edit; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY milestone_edit ON public.milestones_qa FOR UPDATE TO authenticated USING (((deleted_at IS NULL) AND private.can_manage_project(project_id))) WITH CHECK (private.can_manage_project(project_id));


--
-- Name: milestones_qa milestone_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY milestone_read ON public.milestones_qa FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND private.can_read_project(project_id)));


--
-- Name: milestones_qa; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.milestones_qa ENABLE ROW LEVEL SECURITY;

--
-- Name: users profile_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY profile_read ON public.users FOR SELECT TO authenticated USING (private.can_read_owner(id));


--
-- Name: projects project_add; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY project_add ON public.projects FOR INSERT TO authenticated WITH CHECK ((private.is_ops() OR ((private.role_of_me() = 'dept_lead'::public.app_role) AND private.can_manage_user(lead_owner_id))));


--
-- Name: projects project_edit; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY project_edit ON public.projects FOR UPDATE TO authenticated USING (private.can_manage_project(id)) WITH CHECK ((private.is_ops() OR ((private.role_of_me() = 'dept_lead'::public.app_role) AND private.can_manage_user(lead_owner_id))));


--
-- Name: projects project_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY project_read ON public.projects FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND private.can_read_project(id)));


--
-- Name: projects; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

--
-- Name: clients scoped_insert; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY scoped_insert ON public.clients FOR INSERT TO authenticated WITH CHECK ((private.is_ops() OR ((private.role_of_me() = 'dept_lead'::public.app_role) AND private.can_manage_user(owner_id))));


--
-- Name: leads scoped_insert; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY scoped_insert ON public.leads FOR INSERT TO authenticated WITH CHECK ((private.is_ops() OR ((private.role_of_me() = 'dept_lead'::public.app_role) AND private.can_manage_user(owner_id))));


--
-- Name: clients scoped_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY scoped_read ON public.clients FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND private.can_read_owner(owner_id)));


--
-- Name: leads scoped_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY scoped_read ON public.leads FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND private.can_read_owner(owner_id)));


--
-- Name: clients scoped_update; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY scoped_update ON public.clients FOR UPDATE TO authenticated USING (((deleted_at IS NULL) AND (private.is_ops() OR ((private.role_of_me() = 'dept_lead'::public.app_role) AND private.can_manage_user(owner_id))))) WITH CHECK ((private.is_ops() OR ((private.role_of_me() = 'dept_lead'::public.app_role) AND private.can_manage_user(owner_id))));


--
-- Name: leads scoped_update; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY scoped_update ON public.leads FOR UPDATE TO authenticated USING (((deleted_at IS NULL) AND (private.is_ops() OR ((private.role_of_me() = 'dept_lead'::public.app_role) AND private.can_manage_user(owner_id))))) WITH CHECK ((private.is_ops() OR ((private.role_of_me() = 'dept_lead'::public.app_role) AND private.can_manage_user(owner_id))));


--
-- Name: commercial_submissions submission_add; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY submission_add ON public.commercial_submissions FOR INSERT TO authenticated WITH CHECK (((private.role_of_me() IS NOT NULL) AND (submitter_id = auth.uid()) AND (status = 'pending'::public.review_status) AND (verified_amount IS NULL) AND (reviewed_by IS NULL)));


--
-- Name: commercial_submissions submission_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY submission_read ON public.commercial_submissions FOR SELECT TO authenticated USING ((private.is_director() OR ((private.role_of_me() IS NOT NULL) AND (submitter_id = auth.uid()))));


--
-- Name: tasks task_add; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY task_add ON public.tasks FOR INSERT TO authenticated WITH CHECK ((private.can_manage_project(project_id) AND private.can_assign_user(assignee_id)));


--
-- Name: tasks task_edit; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY task_edit ON public.tasks FOR UPDATE TO authenticated USING (private.manages_task(id)) WITH CHECK ((private.can_manage_project(project_id) AND private.can_manage_user(assignee_id)));


--
-- Name: tasks task_read; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY task_read ON public.tasks FOR SELECT TO authenticated USING (((deleted_at IS NULL) AND (private.manages_task(id) OR private.owns_task(id))));


--
-- Name: tasks; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: time_logs; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.time_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA private; Type: ACL; Schema: -; Owner: postgres
--

GRANT USAGE ON SCHEMA private TO authenticated;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION audit_change(); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.audit_change() FROM PUBLIC;


--
-- Name: FUNCTION can_assign_user(target uuid); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.can_assign_user(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.can_assign_user(target uuid) TO authenticated;


--
-- Name: FUNCTION can_manage_project(pid uuid); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.can_manage_project(pid uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.can_manage_project(pid uuid) TO authenticated;


--
-- Name: FUNCTION can_manage_user(target uuid); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.can_manage_user(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.can_manage_user(target uuid) TO authenticated;


--
-- Name: FUNCTION can_read_lead(lid uuid); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.can_read_lead(lid uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.can_read_lead(lid uuid) TO authenticated;


--
-- Name: FUNCTION can_read_owner(target uuid); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.can_read_owner(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.can_read_owner(target uuid) TO authenticated;


--
-- Name: FUNCTION can_read_project(pid uuid); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.can_read_project(pid uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.can_read_project(pid uuid) TO authenticated;


--
-- Name: FUNCTION check_log_dates(); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.check_log_dates() FROM PUBLIC;


--
-- Name: FUNCTION check_task_links(); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.check_task_links() FROM PUBLIC;


--
-- Name: FUNCTION guard_lead_conversion(); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.guard_lead_conversion() FROM PUBLIC;


--
-- Name: FUNCTION handle_new_user(); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC;


--
-- Name: FUNCTION is_director(); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.is_director() FROM PUBLIC;
GRANT ALL ON FUNCTION private.is_director() TO authenticated;


--
-- Name: FUNCTION is_ops(); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.is_ops() FROM PUBLIC;
GRANT ALL ON FUNCTION private.is_ops() TO authenticated;


--
-- Name: FUNCTION manages_task(tid uuid); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.manages_task(tid uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.manages_task(tid uuid) TO authenticated;


--
-- Name: FUNCTION owns_task(tid uuid); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.owns_task(tid uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.owns_task(tid uuid) TO authenticated;


--
-- Name: FUNCTION role_of_me(); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.role_of_me() FROM PUBLIC;
GRANT ALL ON FUNCTION private.role_of_me() TO authenticated;


--
-- Name: FUNCTION touch_updated(); Type: ACL; Schema: private; Owner: postgres
--

REVOKE ALL ON FUNCTION private.touch_updated() FROM PUBLIC;


--
-- Name: FUNCTION archive_task(p_task_id uuid); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.archive_task(p_task_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.archive_task(p_task_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.archive_task(p_task_id uuid) TO service_role;


--
-- Name: FUNCTION convert_lead(lead uuid, project_name text, target_date date); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.convert_lead(lead uuid, project_name text, target_date date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.convert_lead(lead uuid, project_name text, target_date date) TO service_role;
GRANT ALL ON FUNCTION public.convert_lead(lead uuid, project_name text, target_date date) TO authenticated;


--
-- Name: FUNCTION create_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.create_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean) TO service_role;
GRANT ALL ON FUNCTION public.create_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean) TO authenticated;


--
-- Name: TABLE commercial_submissions; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.commercial_submissions TO service_role;
GRANT SELECT,INSERT ON TABLE public.commercial_submissions TO authenticated;


--
-- Name: COLUMN commercial_submissions.id; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT(id) ON TABLE public.commercial_submissions TO authenticated;


--
-- Name: COLUMN commercial_submissions.title; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT(title),INSERT(title) ON TABLE public.commercial_submissions TO authenticated;


--
-- Name: COLUMN commercial_submissions.status; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT(status) ON TABLE public.commercial_submissions TO authenticated;


--
-- Name: COLUMN commercial_submissions.saved_at; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT(saved_at) ON TABLE public.commercial_submissions TO authenticated;


--
-- Name: COLUMN commercial_submissions.evidence_url; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(evidence_url) ON TABLE public.commercial_submissions TO authenticated;


--
-- Name: COLUMN commercial_submissions.decision_note; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT(decision_note) ON TABLE public.commercial_submissions TO authenticated;


--
-- Name: FUNCTION director_submissions(); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.director_submissions() FROM PUBLIC;
GRANT ALL ON FUNCTION public.director_submissions() TO service_role;
GRANT ALL ON FUNCTION public.director_submissions() TO authenticated;


--
-- Name: FUNCTION review_commercial(submission uuid, decision public.review_status, amount numeric, project uuid, note text); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.review_commercial(submission uuid, decision public.review_status, amount numeric, project uuid, note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.review_commercial(submission uuid, decision public.review_status, amount numeric, project uuid, note text) TO service_role;
GRANT ALL ON FUNCTION public.review_commercial(submission uuid, decision public.review_status, amount numeric, project uuid, note text) TO authenticated;


--
-- Name: FUNCTION review_leave(leave_id uuid, decision public.review_status); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.review_leave(leave_id uuid, decision public.review_status) FROM PUBLIC;
GRANT ALL ON FUNCTION public.review_leave(leave_id uuid, decision public.review_status) TO service_role;
GRANT ALL ON FUNCTION public.review_leave(leave_id uuid, decision public.review_status) TO authenticated;


--
-- Name: FUNCTION set_user_role(target uuid, new_role public.app_role); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.set_user_role(target uuid, new_role public.app_role) FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_user_role(target uuid, new_role public.app_role) TO service_role;
GRANT ALL ON FUNCTION public.set_user_role(target uuid, new_role public.app_role) TO authenticated;


--
-- Name: FUNCTION stop_my_timer(log_id uuid); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.stop_my_timer(log_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.stop_my_timer(log_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.stop_my_timer(log_id uuid) TO authenticated;


--
-- Name: FUNCTION update_my_task(task uuid, next_status public.task_status, note text, proof text); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.update_my_task(task uuid, next_status public.task_status, note text, proof text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.update_my_task(task uuid, next_status public.task_status, note text, proof text) TO service_role;
GRANT ALL ON FUNCTION public.update_my_task(task uuid, next_status public.task_status, note text, proof text) TO authenticated;


--
-- Name: FUNCTION update_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.update_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.update_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean) TO service_role;
GRANT ALL ON FUNCTION public.update_user_profile(target uuid, profile_name text, profile_department text, capacity numeric, active boolean) TO authenticated;


--
-- Name: FUNCTION verify_time_log(log_id uuid); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.verify_time_log(log_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.verify_time_log(log_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.verify_time_log(log_id uuid) TO authenticated;


--
-- Name: TABLE audit_logs; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.audit_logs TO service_role;
GRANT SELECT ON TABLE public.audit_logs TO authenticated;


--
-- Name: TABLE clients; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.clients TO service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.clients TO authenticated;


--
-- Name: TABLE employee_finance_meta; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.employee_finance_meta TO service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.employee_finance_meta TO authenticated;


--
-- Name: TABLE finance_contracts; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.finance_contracts TO service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.finance_contracts TO authenticated;


--
-- Name: TABLE finance_expenses; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.finance_expenses TO service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.finance_expenses TO authenticated;


--
-- Name: TABLE finance_invoices; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.finance_invoices TO service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.finance_invoices TO authenticated;


--
-- Name: TABLE lead_activities; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.lead_activities TO service_role;
GRANT SELECT ON TABLE public.lead_activities TO authenticated;


--
-- Name: COLUMN lead_activities.lead_id; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(lead_id) ON TABLE public.lead_activities TO authenticated;


--
-- Name: COLUMN lead_activities.channel; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(channel) ON TABLE public.lead_activities TO authenticated;


--
-- Name: COLUMN lead_activities.summary; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(summary) ON TABLE public.lead_activities TO authenticated;


--
-- Name: TABLE leads; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.leads TO service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.leads TO authenticated;


--
-- Name: TABLE leaves; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.leaves TO service_role;
GRANT SELECT,INSERT ON TABLE public.leaves TO authenticated;


--
-- Name: COLUMN leaves.start_date; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(start_date) ON TABLE public.leaves TO authenticated;


--
-- Name: COLUMN leaves.end_date; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(end_date) ON TABLE public.leaves TO authenticated;


--
-- Name: COLUMN leaves.leave_type; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(leave_type) ON TABLE public.leaves TO authenticated;


--
-- Name: TABLE milestones_qa; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.milestones_qa TO service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.milestones_qa TO authenticated;


--
-- Name: TABLE projects; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.projects TO service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.projects TO authenticated;


--
-- Name: TABLE tasks; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.tasks TO service_role;
GRANT SELECT,INSERT,UPDATE ON TABLE public.tasks TO authenticated;


--
-- Name: TABLE time_logs; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.time_logs TO service_role;
GRANT SELECT,INSERT ON TABLE public.time_logs TO authenticated;


--
-- Name: COLUMN time_logs.task_id; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(task_id) ON TABLE public.time_logs TO authenticated;


--
-- Name: COLUMN time_logs.log_date; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(log_date) ON TABLE public.time_logs TO authenticated;


--
-- Name: COLUMN time_logs.hours_spent; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(hours_spent) ON TABLE public.time_logs TO authenticated;


--
-- Name: COLUMN time_logs.started_at; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(started_at) ON TABLE public.time_logs TO authenticated;


--
-- Name: COLUMN time_logs.ended_at; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(ended_at) ON TABLE public.time_logs TO authenticated;


--
-- Name: COLUMN time_logs.is_billable; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(is_billable) ON TABLE public.time_logs TO authenticated;


--
-- Name: COLUMN time_logs.work_note; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(work_note) ON TABLE public.time_logs TO authenticated;


--
-- Name: COLUMN time_logs.evidence_url; Type: ACL; Schema: public; Owner: postgres
--

GRANT INSERT(evidence_url) ON TABLE public.time_logs TO authenticated;


--
-- Name: TABLE users; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.users TO service_role;
GRANT SELECT ON TABLE public.users TO authenticated;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: supabase_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: supabase_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: supabase_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- PostgreSQL database dump complete
--

\unrestrict lv3d9pweyf6Q95hGjsTsGWbO881aTzw5hJRdZodE4KKX6guDPIlmesWsRbDu0pX


CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();
