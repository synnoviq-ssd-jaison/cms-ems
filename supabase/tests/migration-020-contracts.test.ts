/**
 * Static SQL and handler contract verification for migration 020 (DEF-EMS-08).
 * NOTE: This does NOT execute SQL against PostgreSQL. Actual DB execution requires
 * an isolated local/test Supabase PostgreSQL instance with frozen migration 001.
 */
import { describe, expect, it } from 'vitest'
import migration020 from '../migrations/020_atomic_user_profile_role_rpc.sql?raw'
import rollback020 from '../rollbacks/020_rollback_atomic_user_profile_role_rpc.sql?raw'
import adminInviteHandler from '../functions/admin-invite-user/index.ts?raw'

describe('migration 020 atomic user profile + role contracts (DEF-EMS-08)', () => {
  it('defines hardened transactional RPCs with explicit authorization, validation, and grants', () => {
    expect(migration020).toContain('BEGIN;')
    expect(migration020).toContain('COMMIT;')
    expect(migration020).toContain('CREATE OR REPLACE FUNCTION public.update_user_profile_and_role(')
    expect(migration020).toContain('CREATE OR REPLACE FUNCTION public.create_user_profile_and_role(')
    expect(migration020).toContain('SECURITY DEFINER')
    expect(migration020).toContain("SET search_path TO ''")
    expect(migration020).toContain("u.role = 'director'")
    expect(migration020).toContain("ERRCODE = '42501'")
    expect(migration020).toContain("ERRCODE = '22023'")
    expect(migration020).toContain("ERRCODE = 'P0002'")
    expect(migration020).toContain('p_update_role boolean DEFAULT false')
    expect(migration020).toContain('p_update_gender_category boolean DEFAULT false')
    expect(migration020).toContain('gender_category = CASE WHEN v_do_gender THEN p_gender_category ELSE gender_category END')
    expect(migration020).toContain('role = CASE WHEN v_do_role THEN v_typed.role ELSE role END')
    expect(migration020).toContain('pg_catalog.jsonb_populate_record(')
    expect(migration020).toContain('REVOKE ALL ON FUNCTION public.update_user_profile_and_role(uuid, text, text, numeric, boolean, boolean, text, boolean, text) FROM PUBLIC, anon;')
    expect(migration020).toContain('GRANT EXECUTE ON FUNCTION public.update_user_profile_and_role(uuid, text, text, numeric, boolean, boolean, text, boolean, text) TO authenticated;')
    expect(migration020).toContain('REVOKE ALL ON FUNCTION public.create_user_profile_and_role(uuid, text, text, numeric, boolean, text) FROM PUBLIC, anon;')
    expect(migration020).toContain('GRANT EXECUTE ON FUNCTION public.create_user_profile_and_role(uuid, text, text, numeric, boolean, text) TO authenticated;')
  })

  it('provides a transactional exact-signature rollback without CASCADE', () => {
    expect(rollback020).toContain('BEGIN;')
    expect(rollback020).toContain('COMMIT;')
    const sqlOnly = rollback020
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n')
    expect(sqlOnly).not.toMatch(/\bCASCADE\b/i)
    expect(rollback020).toContain(
      'DROP FUNCTION IF EXISTS public.create_user_profile_and_role(uuid, text, text, numeric, boolean, text);',
    )
    expect(rollback020).toContain(
      'DROP FUNCTION IF EXISTS public.update_user_profile_and_role(uuid, text, text, numeric, boolean, boolean, text, boolean, text);',
    )
  })

  it('uses single atomic RPC calls in admin-invite-user without sequential profile/role writes', () => {
    expect(adminInviteHandler).toContain("userClient.rpc('update_user_profile_and_role'")
    expect(adminInviteHandler).toContain("userClient.rpc('create_user_profile_and_role'")
    expect(adminInviteHandler).not.toContain("rpc('update_user_profile'")
    expect(adminInviteHandler).not.toContain("rpc('create_user_profile'")
    expect(adminInviteHandler).not.toContain("rpc('set_user_role'")
  })
})
