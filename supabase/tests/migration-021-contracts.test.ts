/**
 * Static SQL contract verification for migration 021 (DEF-02).
 * NOTE: This does NOT execute SQL against PostgreSQL. Actual DB execution requires
 * an isolated local/test Supabase PostgreSQL instance with migrations 001-020.
 */
import { describe, expect, it } from 'vitest'
import migration021 from '../migrations/021_fix_review_leave_rejection_note_return.sql?raw'
import rollback021 from '../rollbacks/021_rollback_fix_review_leave_rejection_note_return.sql?raw'

describe('migration 021 review_leave_with_policy rejection_note return contracts (DEF-02)', () => {
  it('returns jsonb containing rejection_note and preserves migration 017 security and policy logic', () => {
    expect(migration021).toContain('BEGIN;')
    expect(migration021).toContain('COMMIT;')
    expect(migration021).toContain(
      'DROP FUNCTION IF EXISTS public.review_leave_with_policy(uuid, public.review_status, text);',
    )
    expect(migration021).toContain('RETURNS jsonb')
    expect(migration021).toContain('SECURITY DEFINER')
    expect(migration021).toContain("SET search_path TO ''")
    expect(migration021).toContain("u.role IN ('director', 'system_manager', 'dept_lead')")
    expect(migration021).toContain(
      "v_role = 'dept_lead' AND NOT private.same_active_department(v_uid, v_leave.user_id)",
    )
    expect(migration021).toContain(
      "rejection_note = NULLIF(pg_catalog.btrim(p_note, E' \\t\\r\\n'), ''),",
    )
    expect(migration021).toContain('RETURNING * INTO v_updated;')
    expect(migration021).toContain("'rejection_note', v_updated.rejection_note,")
    expect(migration021).toContain(
      'PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_leave.user_id::text));',
    )
    expect(migration021).toContain('REVOKE ALL ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) FROM PUBLIC, anon;')
    expect(migration021).toContain('GRANT EXECUTE ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) TO authenticated;')
    const sqlOnly = migration021
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n')
    expect(sqlOnly).not.toMatch(/\bCASCADE\b/i)
    // Approved branch must not overwrite rejection_note.
    const approvedSection = sqlOnly.slice(sqlOnly.indexOf('PERFORM pg_catalog.pg_advisory_xact_lock'))
    const approvedUpdate = approvedSection.slice(0, approvedSection.indexOf('RETURNING * INTO v_updated;'))
    expect(approvedUpdate).not.toContain('rejection_note')
  })

  it('provides a transactional exact-signature rollback without CASCADE restoring RETURNS void', () => {
    expect(rollback021).toContain('BEGIN;')
    expect(rollback021).toContain('COMMIT;')
    expect(rollback021).toContain(
      'DROP FUNCTION IF EXISTS public.review_leave_with_policy(uuid, public.review_status, text);',
    )
    expect(rollback021).toContain('RETURNS void')
    expect(rollback021).toContain('rejection_note = NULLIF(pg_catalog.btrim(p_note), \'\'),')
    expect(rollback021).toContain('REVOKE ALL ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) FROM PUBLIC, anon;')
    expect(rollback021).toContain('GRANT EXECUTE ON FUNCTION public.review_leave_with_policy(uuid, public.review_status, text) TO authenticated;')
    const sqlOnly = rollback021
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n')
    expect(sqlOnly).not.toMatch(/\bCASCADE\b/i)
  })
})
