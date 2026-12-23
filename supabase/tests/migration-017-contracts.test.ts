/**
 * Static SQL contract verification for migrations 017 and rollbacks 008, 010, 011, 017.
 * NOTE: This does NOT execute SQL against PostgreSQL. Actual DB execution requires
 * an isolated local Supabase/PostgreSQL instance with frozen migration 001.
 */
import { describe, expect, it } from 'vitest'
import migration017 from '../migrations/017_attendance_audit_security_hardening.sql?raw'
import rollback017 from '../rollbacks/017_rollback_attendance_audit_security_hardening.sql?raw'
import rollback010 from '../rollbacks/010_rollback_list_archived_records_rpc.sql?raw'
import rollback011 from '../rollbacks/011_rollback_archive_client_lead_project_rpcs.sql?raw'
import rollback008 from '../rollbacks/008_rollback_conversion_task_schedule_archive.sql?raw'
import rollback012Doc from '../rollbacks/012_ROLLBACK_STRATEGY.md?raw'

describe('migration 017 and rollback static SQL contracts', () => {
  it('hardens attendance tables, email_audit_logs, dept_lead scope, and director-only gender RPC', () => {
    expect(migration017).toContain('DROP POLICY IF EXISTS attendance_sessions_own_insert')
    expect(migration017).toContain('DROP POLICY IF EXISTS attendance_sessions_own_update')
    expect(migration017).toContain('DROP POLICY IF EXISTS attendance_breaks_own_insert')
    expect(migration017).toContain('DROP POLICY IF EXISTS attendance_breaks_own_update')
    expect(migration017).toContain('GRANT SELECT ON TABLE public.attendance_sessions TO authenticated;')
    expect(migration017).toContain('GRANT SELECT ON TABLE public.attendance_breaks TO authenticated;')

    expect(migration017).toContain('DROP POLICY IF EXISTS email_audit_logs_auth_insert')
    expect(migration017).toContain('GRANT SELECT ON TABLE public.email_audit_logs TO authenticated;')
    expect(migration017).toContain('GRANT SELECT, INSERT ON TABLE public.email_audit_logs TO service_role;')

    // Director-only set_user_gender_category
    expect(migration017).toContain("u.role = 'director'")
    expect(migration017).not.toContain("u.role IN ('director', 'system_manager')\n  ) THEN\n    RAISE EXCEPTION 'Not authorized to update employee gender category.'")

    // Dept-lead department scoping helpers
    expect(migration017).toContain('CREATE OR REPLACE FUNCTION private.same_active_department(')
    expect(migration017).toContain('p_actor_id IS DISTINCT FROM auth.uid()')
    expect(migration017).toContain('private.can_dept_lead_manage_project(')
    expect(migration017).toContain("v_role = 'dept_lead' AND NOT private.same_active_department(v_uid, v_leave.user_id)")
  })

  it('provides transactional exact-signature rollbacks without CASCADE for 010, 011, and 017', () => {
    for (const sql of [rollback010, rollback011, rollback017]) {
      expect(sql).toContain('BEGIN;')
      expect(sql).toContain('COMMIT;')
      const sqlWithoutComments = sql
        .split(/\r?\n/)
        .filter((line) => !line.trimStart().startsWith('--'))
        .join('\n')
      expect(sqlWithoutComments).not.toMatch(/\bCASCADE\b/i)
    }

    expect(rollback010).toContain('DROP FUNCTION IF EXISTS public.list_archived_clients();')
    expect(rollback010).toContain('DROP FUNCTION IF EXISTS public.list_archived_leads();')
    expect(rollback010).toContain('DROP FUNCTION IF EXISTS public.list_archived_projects();')
    expect(rollback010).toContain('DROP FUNCTION IF EXISTS public.list_archived_tasks();')

    expect(rollback011).toContain('DROP FUNCTION IF EXISTS public.archive_client(uuid);')
    expect(rollback011).toContain('DROP FUNCTION IF EXISTS public.archive_lead(uuid);')
    expect(rollback011).toContain('DROP FUNCTION IF EXISTS public.archive_project(uuid);')

    expect(rollback017).toContain('SECURITY WARNING:')
    expect(rollback017).toContain("u.role IN ('director', 'system_manager')")
    expect(rollback017).toContain('DROP FUNCTION IF EXISTS private.same_active_department(uuid, uuid);')
  })

  it('guards 008 rollback against missing pre-008 can_read_project and documents 012 strategy', () => {
    expect(rollback008).toContain('RAISE EXCEPTION')
    expect(rollback008).toContain('private.can_read_project(pid uuid)')
    expect(rollback012Doc).toContain('013_rollback_cross_month_leave_paid_days.sql')
    expect(rollback012Doc).toContain('009_rollback_leave_policy_enforcement.sql')
  })

  it('tightens leave_docs_authorized_read storage RLS safely and restores it before dropping helpers on rollback', () => {
    expect(migration017).toContain('CREATE OR REPLACE FUNCTION private.try_parse_uuid(p_text text)')
    expect(migration017).toContain('REVOKE ALL ON FUNCTION private.try_parse_uuid(text) FROM PUBLIC, anon;')
    expect(migration017).toContain('GRANT EXECUTE ON FUNCTION private.try_parse_uuid(text) TO authenticated;')
    expect(migration017).toContain('DROP POLICY IF EXISTS leave_docs_authorized_read ON storage.objects;')
    expect(migration017).toContain("bucket_id = 'leave-documents'")
    expect(migration017).toContain('AND me.is_active = true')
    expect(migration017).toContain("(storage.foldername(name))[1] = auth.uid()::text")
    expect(migration017).toContain("private.role_of_me() IN ('director', 'system_manager')")
    expect(migration017).toContain('private.try_parse_uuid((storage.foldername(name))[1])')
    // Must not alter upload policy (strip comments before asserting)
    const migration017SqlOnly = migration017
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n')
    expect(migration017SqlOnly).not.toContain('leave_docs_owner_insert')

    // Rollback must restore Migration 009 policy BEFORE dropping try_parse_uuid & same_active_department
    const restorePolicyIdx = rollback017.indexOf('CREATE POLICY leave_docs_authorized_read')
    const dropTryParseIdx = rollback017.indexOf('DROP FUNCTION IF EXISTS private.try_parse_uuid(text);')
    const dropSameDeptIdx = rollback017.indexOf('DROP FUNCTION IF EXISTS private.same_active_department(uuid, uuid);')
    expect(restorePolicyIdx).toBeGreaterThan(-1)
    expect(dropTryParseIdx).toBeGreaterThan(restorePolicyIdx)
    expect(dropSameDeptIdx).toBeGreaterThan(restorePolicyIdx)
    expect(rollback017).toContain("private.role_of_me() IN ('director', 'system_manager', 'dept_lead')")
    expect(rollback017).toMatch(/cross-department/i)
  })
})
