-- Migration 006: Centralized Recipient-Based Notifications & Server-Side Reminder Outbox
-- Preserves 001_initial_schema.sql and enforces strict recipient-only RLS.

BEGIN;

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  title text NOT NULL,
  description text NOT NULL,
  link_path text,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  dedup_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created
  ON public.notifications (recipient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON public.notifications (recipient_id, is_read)
  WHERE is_read = false;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (recipient_id = auth.uid());

DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
CREATE POLICY notifications_update_own
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

GRANT SELECT, UPDATE ON TABLE public.notifications TO authenticated;

CREATE TABLE IF NOT EXISTS public.reminder_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reminder_type text NOT NULL CHECK (reminder_type IN ('lead_followup', 'task_deadline', 'task_overdue', 'project_deadline')),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  recipient_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  scheduled_for timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'cancelled')),
  dedup_key text UNIQUE,
  sent_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reminder_jobs_due
  ON public.reminder_jobs (status, scheduled_for)
  WHERE status = 'pending';

ALTER TABLE public.reminder_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reminder_jobs_select_own ON public.reminder_jobs;
CREATE POLICY reminder_jobs_select_own
  ON public.reminder_jobs
  FOR SELECT
  TO authenticated
  USING (recipient_id = auth.uid());

GRANT SELECT ON TABLE public.reminder_jobs TO authenticated;

CREATE OR REPLACE FUNCTION private.enqueue_notification(
  p_recipient_id uuid,
  p_actor_id uuid,
  p_event_type text,
  p_entity_type text,
  p_entity_id uuid,
  p_title text,
  p_description text,
  p_link_path text,
  p_dedup_key text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF p_recipient_id IS NULL THEN
    RETURN;
  END IF;

  -- Only notify active users.
  IF NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = p_recipient_id AND u.is_active = true
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (
    recipient_id, actor_id, event_type, entity_type, entity_id,
    title, description, link_path, dedup_key
  )
  VALUES (
    p_recipient_id, p_actor_id, p_event_type, p_entity_type, p_entity_id,
    p_title, p_description, p_link_path, p_dedup_key
  )
  ON CONFLICT (dedup_key) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_notification_read(p_notification_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  UPDATE public.notifications
  SET is_read = true,
      read_at = COALESCE(read_at, pg_catalog.now())
  WHERE id = p_notification_id
    AND recipient_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  UPDATE public.notifications
  SET is_read = true,
      read_at = COALESCE(read_at, pg_catalog.now())
  WHERE recipient_id = auth.uid()
    AND is_read = false;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_notification_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_notification_read(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.mark_all_notifications_read() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;

-- Process due reminder jobs (called by server-side cron/worker or authorized endpoint).
CREATE OR REPLACE FUNCTION public.process_due_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_job RECORD;
  v_count integer := 0;
BEGIN
  FOR v_job IN
    SELECT *
    FROM public.reminder_jobs
    WHERE status = 'pending'
      AND scheduled_for <= pg_catalog.now()
    ORDER BY scheduled_for ASC
    FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM private.enqueue_notification(
      v_job.recipient_id,
      NULL,
      v_job.reminder_type,
      v_job.entity_type,
      v_job.entity_id,
      CASE v_job.reminder_type
        WHEN 'lead_followup' THEN 'Lead Follow-up Reminder'
        WHEN 'task_deadline' THEN 'Task Deadline Approaching'
        WHEN 'task_overdue' THEN 'Task Overdue'
        ELSE 'Project Deadline Reminder'
      END,
      'Scheduled reminder for your assigned ' || v_job.entity_type || '.',
      CASE v_job.entity_type
        WHEN 'lead' THEN '/leads'
        WHEN 'task' THEN '/my-tasks'
        WHEN 'project' THEN '/projects/' || v_job.entity_id::text
        ELSE '/'
      END,
      'rem-' || v_job.id::text
    );

    UPDATE public.reminder_jobs
    SET status = 'sent',
        sent_at = pg_catalog.now(),
        updated_at = pg_catalog.now()
    WHERE id = v_job.id;

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.process_due_reminders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_due_reminders() TO authenticated, service_role;

-- Trigger: Tasks notifications + deadline reminder scheduling
CREATE OR REPLACE FUNCTION private.notify_task_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM private.enqueue_notification(
      NEW.assignee_id,
      auth.uid(),
      'task_assigned',
      'task',
      NEW.id,
      'New Task Assigned',
      'You were assigned task: ' || NEW.title,
      '/my-tasks',
      NULL
    );

    IF NEW.due_date IS NOT NULL THEN
      INSERT INTO public.reminder_jobs (
        reminder_type, entity_type, entity_id, recipient_id, scheduled_for, dedup_key
      )
      VALUES (
        'task_deadline', 'task', NEW.id, NEW.assignee_id,
        ((NEW.due_date::timestamp - interval '24 hours') AT TIME ZONE 'Asia/Kolkata'),
        'task-deadline-' || NEW.id::text || '-' || NEW.assignee_id::text || '-' || NEW.due_date::text
      )
      ON CONFLICT (dedup_key) DO NOTHING;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.assignee_id IS DISTINCT FROM OLD.assignee_id THEN
      PERFORM private.enqueue_notification(
        NEW.assignee_id, auth.uid(), 'task_reassigned', 'task', NEW.id,
        'Task Assigned to You', 'Task reassigned to you: ' || NEW.title, '/my-tasks', NULL
      );
      PERFORM private.enqueue_notification(
        OLD.assignee_id, auth.uid(), 'task_reassigned', 'task', NEW.id,
        'Task Reassigned', 'Task "' || NEW.title || '" was reassigned.', '/tasks/' || NEW.id::text, NULL
      );
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NEW.status = 'review' THEN
        -- Notify project owner & directors
        PERFORM private.enqueue_notification(
          p.lead_owner_id, auth.uid(), 'task_review_requested', 'task', NEW.id,
          'Task Submitted for Review', 'Task "' || NEW.title || '" is ready for review.', '/tasks/' || NEW.id::text, NULL
        )
        FROM public.projects p WHERE p.id = NEW.project_id;
      ELSIF NEW.status = 'done' AND OLD.status = 'review' THEN
        PERFORM private.enqueue_notification(
          NEW.assignee_id, auth.uid(), 'task_approved', 'task', NEW.id,
          'Task Approved', 'Your task "' || NEW.title || '" was marked Done.', '/my-tasks', NULL
        );
      ELSIF NEW.status = 'todo' AND OLD.status = 'review' THEN
        PERFORM private.enqueue_notification(
          NEW.assignee_id, auth.uid(), 'task_rejected', 'task', NEW.id,
          'Task Returned from Review', 'Your task "' || NEW.title || '" was returned for updates.', '/my-tasks', NULL
        );
      END IF;

      IF NEW.status = 'done' OR NEW.deleted_at IS NOT NULL THEN
        UPDATE public.reminder_jobs
        SET status = 'cancelled', cancelled_at = pg_catalog.now(), updated_at = pg_catalog.now()
        WHERE entity_type = 'task' AND entity_id = NEW.id AND status = 'pending';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_task_events ON public.tasks;
CREATE TRIGGER trg_notify_task_events
  AFTER INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION private.notify_task_events();

-- Trigger: Leads assignment, reassignment, and follow-up reminder scheduling
CREATE OR REPLACE FUNCTION private.notify_lead_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM private.enqueue_notification(
      NEW.owner_id, auth.uid(), 'lead_assigned', 'lead', NEW.id,
      'Lead Assigned', 'You were assigned lead: ' || NEW.title, '/leads', NULL
    );

    IF NEW.next_followup_at IS NOT NULL AND NEW.stage NOT IN ('won', 'lost') AND NEW.deleted_at IS NULL THEN
      INSERT INTO public.reminder_jobs (
        reminder_type, entity_type, entity_id, recipient_id, scheduled_for, dedup_key
      )
      VALUES (
        'lead_followup', 'lead', NEW.id, NEW.owner_id, NEW.next_followup_at,
        'lead-followup-' || NEW.id::text || '-' || NEW.owner_id::text || '-' || NEW.next_followup_at::text
      )
      ON CONFLICT (dedup_key) DO NOTHING;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      PERFORM private.enqueue_notification(
        NEW.owner_id, auth.uid(), 'lead_reassigned', 'lead', NEW.id,
        'Lead Assigned to You', 'Lead reassigned to you: ' || NEW.title, '/leads', NULL
      );
      PERFORM private.enqueue_notification(
        OLD.owner_id, auth.uid(), 'lead_reassigned', 'lead', NEW.id,
        'Lead Reassigned', 'Lead "' || NEW.title || '" was reassigned.', '/leads', NULL
      );
    END IF;

    -- Cancel obsolete reminders on stage close, archive, or schedule/owner change
    IF NEW.deleted_at IS NOT NULL
       OR NEW.stage IN ('won', 'lost')
       OR NEW.next_followup_at IS DISTINCT FROM OLD.next_followup_at
       OR NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      UPDATE public.reminder_jobs
      SET status = 'cancelled', cancelled_at = pg_catalog.now(), updated_at = pg_catalog.now()
      WHERE entity_type = 'lead' AND entity_id = NEW.id AND status = 'pending';
    END IF;

    IF NEW.next_followup_at IS NOT NULL
       AND NEW.stage NOT IN ('won', 'lost')
       AND NEW.deleted_at IS NULL
       AND (NEW.next_followup_at IS DISTINCT FROM OLD.next_followup_at OR NEW.owner_id IS DISTINCT FROM OLD.owner_id) THEN
      INSERT INTO public.reminder_jobs (
        reminder_type, entity_type, entity_id, recipient_id, scheduled_for, dedup_key
      )
      VALUES (
        'lead_followup', 'lead', NEW.id, NEW.owner_id, NEW.next_followup_at,
        'lead-followup-' || NEW.id::text || '-' || NEW.owner_id::text || '-' || NEW.next_followup_at::text
      )
      ON CONFLICT (dedup_key) DO NOTHING;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_lead_events ON public.leads;
CREATE TRIGGER trg_notify_lead_events
  AFTER INSERT OR UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION private.notify_lead_events();

-- Trigger: Leaves, Time Logs, Milestones, Commercial Submissions notifications
CREATE OR REPLACE FUNCTION private.notify_operational_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_approver RECORD;
BEGIN
  IF TG_TABLE_NAME = 'leaves' THEN
    IF TG_OP = 'INSERT' THEN
      FOR v_approver IN
        SELECT u.id FROM public.users u
        WHERE u.is_active = true AND u.role IN ('director', 'system_manager')
      LOOP
        PERFORM private.enqueue_notification(
          v_approver.id, NEW.user_id, 'leave_requested', 'leave', NEW.id,
          'Leave Request Submitted', 'A new leave request requires review.', '/leave-approvals', NULL
        );
      END LOOP;
    ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved', 'rejected') THEN
      PERFORM private.enqueue_notification(
        NEW.user_id, auth.uid(),
        CASE WHEN NEW.status = 'approved' THEN 'leave_approved' ELSE 'leave_rejected' END,
        'leave', NEW.id,
        'Leave Request ' || initcap(NEW.status::text),
        'Your leave request (' || NEW.start_date::text || ' to ' || NEW.end_date::text || ') was ' || NEW.status::text || '.',
        '/leaves',
        NULL
      );
    END IF;
  ELSIF TG_TABLE_NAME = 'time_logs' THEN
    IF TG_OP = 'UPDATE' AND NEW.verified_at IS NOT NULL AND OLD.verified_at IS NULL THEN
      PERFORM private.enqueue_notification(
        NEW.user_id, NEW.verified_by, 'time_log_verified', 'time_log', NEW.id,
        'Time Log Verified', 'Your time log (' || NEW.log_date::text || ') was verified.', '/my-time-logs', NULL
      );
    END IF;
  ELSIF TG_TABLE_NAME = 'commercial_submissions' THEN
    IF TG_OP = 'INSERT' THEN
      FOR v_approver IN
        SELECT u.id FROM public.users u WHERE u.is_active = true AND u.role = 'director'
      LOOP
        PERFORM private.enqueue_notification(
          v_approver.id, NEW.submitter_id, 'commercial_submitted', 'commercial_submission', NEW.id,
          'Commercial Submission Pending Review', 'Submission "' || NEW.title || '" awaits Director review.', '/director/commercial-submissions', NULL
        );
      END LOOP;
    ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved', 'rejected') THEN
      PERFORM private.enqueue_notification(
        NEW.submitter_id, NEW.reviewed_by,
        CASE WHEN NEW.status = 'approved' THEN 'commercial_approved' ELSE 'commercial_rejected' END,
        'commercial_submission', NEW.id,
        'Commercial Submission ' || initcap(NEW.status::text),
        'Your submission "' || NEW.title || '" was ' || NEW.status::text || '.',
        '/my-commercial-submissions',
        NULL
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_leave_events ON public.leaves;
CREATE TRIGGER trg_notify_leave_events
  AFTER INSERT OR UPDATE ON public.leaves
  FOR EACH ROW EXECUTE FUNCTION private.notify_operational_events();

DROP TRIGGER IF EXISTS trg_notify_time_log_events ON public.time_logs;
CREATE TRIGGER trg_notify_time_log_events
  AFTER UPDATE ON public.time_logs
  FOR EACH ROW EXECUTE FUNCTION private.notify_operational_events();

DROP TRIGGER IF EXISTS trg_notify_commercial_events ON public.commercial_submissions;
CREATE TRIGGER trg_notify_commercial_events
  AFTER INSERT OR UPDATE ON public.commercial_submissions
  FOR EACH ROW EXECUTE FUNCTION private.notify_operational_events();

-- Trigger: Project assignment & deadline reminders
CREATE OR REPLACE FUNCTION private.notify_project_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM private.enqueue_notification(
      NEW.lead_owner_id, auth.uid(), 'project_assigned', 'project', NEW.id,
      'Project Assigned', 'You are assigned owner of project: ' || NEW.name, '/projects/' || NEW.id::text, NULL
    );

    IF NEW.target_end IS NOT NULL AND NEW.deleted_at IS NULL THEN
      INSERT INTO public.reminder_jobs (
        reminder_type, entity_type, entity_id, recipient_id, scheduled_for, dedup_key
      )
      VALUES (
        'project_deadline', 'project', NEW.id, NEW.lead_owner_id,
        ((NEW.target_end::timestamp - interval '48 hours') AT TIME ZONE 'Asia/Kolkata'),
        'proj-deadline-' || NEW.id::text || '-' || NEW.lead_owner_id::text || '-' || NEW.target_end::text
      )
      ON CONFLICT (dedup_key) DO NOTHING;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.lead_owner_id IS DISTINCT FROM OLD.lead_owner_id THEN
      PERFORM private.enqueue_notification(
        NEW.lead_owner_id, auth.uid(), 'project_assigned', 'project', NEW.id,
        'Project Assigned to You', 'Project ownership updated: ' || NEW.name, '/projects/' || NEW.id::text, NULL
      );
    END IF;
    IF NEW.deleted_at IS NOT NULL OR NEW.status = 'completed' THEN
      UPDATE public.reminder_jobs
      SET status = 'cancelled', cancelled_at = pg_catalog.now(), updated_at = pg_catalog.now()
      WHERE entity_type = 'project' AND entity_id = NEW.id AND status = 'pending';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_project_events ON public.projects;
CREATE TRIGGER trg_notify_project_events
  AFTER INSERT OR UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION private.notify_project_events();

-- Trigger: Milestone QA review / approval / rejection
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

DROP TRIGGER IF EXISTS trg_notify_milestone_events ON public.milestones_qa;
CREATE TRIGGER trg_notify_milestone_events
  AFTER INSERT OR UPDATE ON public.milestones_qa
  FOR EACH ROW EXECUTE FUNCTION private.notify_milestone_events();

COMMIT;
