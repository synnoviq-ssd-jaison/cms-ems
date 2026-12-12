import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  UsersModuleError,
  assertDirectorAccess,
  inviteEmployee,
  inviteEmployeeSchema,
  listEmployees,
  setUserRole,
  setUserRoleSchema,
  toggleEmployeeActive,
  updateEmployeeProfile,
  updateEmployeeSchema,
  type EmployeeRecord,
} from '@/modules/users'

const mockRpc = vi.fn()
const mockOrder = vi.fn()
const mockEq = vi.fn()
const mockSelect = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({
      select: (...args: unknown[]) => {
        mockSelect(...args)
        return {
          order: (...orderArgs: unknown[]) => mockOrder(...orderArgs),
        }
      },
    }),
  },
}))

const syntheticEmployees: EmployeeRecord[] = [
  {
    id: 'emp-1',
    email: 'alice@example.test',
    full_name: 'Alice Synthetic',
    role: 'employee',
    department_id: 'dept-eng',
    daily_capacity_hours: 8,
    is_active: true,
  },
  {
    id: 'emp-2',
    email: 'bob@example.test',
    full_name: 'Bob Synthetic',
    role: 'dept_lead',
    department_id: 'dept-design',
    daily_capacity_hours: 6,
    is_active: false,
  },
]

describe('users module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRpc.mockResolvedValue({ error: null })
    mockEq.mockReturnThis()
    mockOrder.mockResolvedValue({ data: syntheticEmployees, error: null })
  })

  it('validates invite, update, and role schemas', () => {
    expect(
      inviteEmployeeSchema.safeParse({
        email: 'new@example.test',
        full_name: 'New Employee',
        role: 'employee',
        department_id: 'dept-1',
        daily_capacity_hours: 8,
      }).success,
    ).toBe(true)

    expect(
      inviteEmployeeSchema.safeParse({
        email: 'invalid',
        full_name: 'A',
        role: 'employee',
        department_id: null,
        daily_capacity_hours: 30,
      }).success,
    ).toBe(false)

    expect(
      updateEmployeeSchema.safeParse({
        full_name: 'Updated Name',
        department_id: null,
        daily_capacity_hours: 7,
        is_active: true,
      }).success,
    ).toBe(true)

    expect(setUserRoleSchema.safeParse({ userId: 'emp-1', role: 'dept_lead' }).success).toBe(true)
  })

  it('blocks non-director users from user management operations', async () => {
    expect(() => assertDirectorAccess('employee')).toThrow(UsersModuleError)
    expect(() => assertDirectorAccess('dept_lead')).toThrow(UsersModuleError)
    expect(() => assertDirectorAccess('system_manager')).toThrow(UsersModuleError)

    await expect(listEmployees('employee')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      inviteEmployee('dept_lead', {
        email: 'x@example.test',
        full_name: 'X User',
        role: 'employee',
        department_id: null,
        daily_capacity_hours: 8,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      updateEmployeeProfile('system_manager', {
        id: 'emp-1',
        full_name: 'Alice',
        department_id: null,
        daily_capacity_hours: 8,
        is_active: true,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      setUserRole('employee', { userId: 'emp-1', role: 'director' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('lists and filters employees for director', async () => {
    const result = await listEmployees('director', { search: 'alice' })
    expect(result).toHaveLength(1)
    expect(result[0].email).toBe('alice@example.test')
  })

  it('invites employee via protected server endpoint and create_user_profile RPC', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ userId: 'invited-123' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const res = await inviteEmployee('director', {
      email: 'invited@example.test',
      full_name: 'Invited User',
      role: 'employee',
      department_id: 'dept-eng',
      daily_capacity_hours: 8,
    })

    expect(res.userId).toBe('invited-123')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/users/invite',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    )
    expect(mockRpc).toHaveBeenCalledWith('create_user_profile', {
      p_user_id: 'invited-123',
      p_email: 'invited@example.test',
      p_full_name: 'Invited User',
      p_role: 'employee',
      p_department_id: 'dept-eng',
      p_daily_capacity_hours: 8,
    })

    vi.unstubAllGlobals()
  })

  it('updates employee profile, assigns role, and toggles active status via RPC', async () => {
    await updateEmployeeProfile('director', {
      id: 'emp-1',
      full_name: 'Alice Updated',
      department_id: 'dept-design',
      daily_capacity_hours: 6,
      is_active: true,
    })

    expect(mockRpc).toHaveBeenCalledWith('update_user_profile', {
      p_user_id: 'emp-1',
      p_full_name: 'Alice Updated',
      p_department_id: 'dept-design',
      p_daily_capacity_hours: 6,
      p_is_active: true,
    })

    await setUserRole('director', { userId: 'emp-1', role: 'dept_lead' })
    expect(mockRpc).toHaveBeenCalledWith('set_user_role', {
      p_user_id: 'emp-1',
      p_role: 'dept_lead',
    })

    await toggleEmployeeActive('director', syntheticEmployees[0], false)
    expect(mockRpc).toHaveBeenCalledWith('update_user_profile', {
      p_user_id: 'emp-1',
      p_full_name: 'Alice Synthetic',
      p_department_id: 'dept-eng',
      p_daily_capacity_hours: 8,
      p_is_active: false,
    })
  })
})
