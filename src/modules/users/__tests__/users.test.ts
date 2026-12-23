import { beforeEach, describe, expect, it, vi } from 'vitest'
import directorApiDoc from '../../../../docs/DIRECTOR_USER_MANAGEMENT_API.md?raw'
import topNavbarSource from '@/components/layout/TopNavbar.tsx?raw'
import usersPageSource from '@/modules/users/pages/UsersPage.tsx?raw'
import {
  UsersModuleError,
  assertDirectorAccess,
  executeEmployeeEdit,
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
const mockFunctionsInvoke = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    functions: {
      invoke: (...args: unknown[]) => mockFunctionsInvoke(...args),
    },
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
    department: 'Engineering',
    daily_capacity_hrs: 8,
    is_active: true,
  },
  {
    id: 'emp-2',
    email: 'bob@example.test',
    full_name: 'Bob Synthetic',
    role: 'dept_lead',
    department: 'Design',
    daily_capacity_hrs: 6,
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
        department: 'Engineering',
        daily_capacity_hrs: 8,
        gender_category: 'female',
      }).success,
    ).toBe(true)

    expect(
      inviteEmployeeSchema.safeParse({
        email: 'new@example.test',
        full_name: 'New Employee',
        role: 'employee',
        department: 'Engineering',
        daily_capacity_hrs: 8,
      }).success,
    ).toBe(false)

    expect(
      inviteEmployeeSchema.safeParse({
        email: 'invalid',
        full_name: 'A',
        role: 'employee',
        department: '',
        daily_capacity_hrs: 30,
      }).success,
    ).toBe(false)

    expect(
      updateEmployeeSchema.safeParse({
        full_name: 'Updated Name',
        department: 'Design',
        daily_capacity_hrs: 7,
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
        department: 'Engineering',
        daily_capacity_hrs: 8,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      updateEmployeeProfile('system_manager', {
        id: 'emp-1',
        full_name: 'Alice',
        department: 'Engineering',
        daily_capacity_hrs: 8,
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

  it('invites employee via admin-invite-user Edge Function', async () => {
    mockFunctionsInvoke.mockResolvedValue({
      data: { user: { id: 'invited-123' } },
      error: null,
    })

    const res = await inviteEmployee('director', {
      email: 'invited@example.test',
      full_name: 'Invited User',
      role: 'employee',
      department: 'Engineering',
      daily_capacity_hrs: 8,
      gender_category: 'female',
    })

    expect(res.userId).toBe('invited-123')
    expect(mockFunctionsInvoke).toHaveBeenCalledWith('admin-invite-user', {
      body: expect.objectContaining({
        email: 'invited@example.test',
        full_name: 'Invited User',
        role: 'employee',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
      }),
    })
    expect(mockRpc).toHaveBeenCalledWith('set_user_gender_category', {
      p_target_user_id: 'invited-123',
      p_gender_category: 'female',
    })
  })

  it('updates employee profile, gender_category, assigns role, and toggles active status via RPC', async () => {
    await updateEmployeeProfile('director', {
      id: 'emp-1',
      full_name: 'Alice Updated',
      department: 'Design',
      daily_capacity_hrs: 6,
      is_active: true,
      gender_category: 'male',
    })

    expect(mockRpc).toHaveBeenCalledWith('update_user_profile', {
      target: 'emp-1',
      profile_name: 'Alice Updated',
      profile_department: 'Design',
      capacity: 6,
      active: true,
    })
    expect(mockRpc).toHaveBeenCalledWith('set_user_gender_category', {
      p_target_user_id: 'emp-1',
      p_gender_category: 'male',
    })

    await setUserRole('director', { userId: 'emp-1', role: 'dept_lead' })
    expect(mockRpc).toHaveBeenCalledWith('set_user_role', {
      target: 'emp-1',
      new_role: 'dept_lead',
    })

    await toggleEmployeeActive('director', syntheticEmployees[0], false)
    expect(mockRpc).toHaveBeenCalledWith('update_user_profile', {
      target: 'emp-1',
      profile_name: 'Alice Synthetic',
      profile_department: 'Engineering',
      capacity: 8,
      active: false,
    })
  })

  it('handles full update, partial role-failure recovery, and unchanged edits cleanly (DEF-EMS-08)', async () => {
    const updateProfile = vi.fn().mockResolvedValue(undefined)
    const setRole = vi.fn().mockResolvedValue(undefined)

    const unchanged = await executeEmployeeEdit({
      employee: syntheticEmployees[0],
      values: {
        full_name: 'Alice Synthetic',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
      },
      nextRole: 'employee',
      updateProfile,
      setRole,
    })
    expect(unchanged.status).toBe('unchanged')
    expect(updateProfile).not.toHaveBeenCalled()
    expect(setRole).not.toHaveBeenCalled()

    const full = await executeEmployeeEdit({
      employee: syntheticEmployees[0],
      values: {
        full_name: 'Alice Lead',
        department: 'Operations',
        daily_capacity_hrs: 7,
        is_active: true,
      },
      nextRole: 'dept_lead',
      updateProfile,
      setRole,
    })
    expect(full).toMatchObject({
      status: 'updated',
      profileUpdated: true,
      roleUpdated: true,
    })

    setRole.mockRejectedValueOnce(new Error('set_user_role failed'))
    const partial = await executeEmployeeEdit({
      employee: syntheticEmployees[0],
      values: {
        full_name: 'Alice Updated',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
      },
      nextRole: 'system_manager',
      updateProfile,
      setRole,
    })
    expect(partial).toMatchObject({
      status: 'partial_failure',
      profileUpdated: true,
      roleUpdated: false,
      errorMessage: 'set_user_role failed',
    })

    updateProfile.mockRejectedValueOnce(new Error('profile save failed'))
    await expect(
      executeEmployeeEdit({
        employee: syntheticEmployees[0],
        values: {
          full_name: 'Alice Fail',
          department: 'Engineering',
          daily_capacity_hrs: 8,
          is_active: true,
        },
        nextRole: 'dept_lead',
        updateProfile,
        setRole,
      }),
    ).rejects.toThrow('profile save failed')
  })

  it('keeps Director API documentation, field names, and TopNavbar titles consistent (DEF-EMS-09)', () => {
    expect(directorApiDoc).toContain('"department":')
    expect(directorApiDoc).toContain('"daily_capacity_hrs":')
    expect(directorApiDoc).not.toContain('department_id')
    expect(directorApiDoc).not.toContain('daily_capacity_hours')

    expect(topNavbarSource).toContain("'/my-time-logs': 'My Time Logs'")
    expect(topNavbarSource).toContain("'/time-logs': 'Time Logs'")
    expect(topNavbarSource).toContain("'/reports': 'Reports'")
    expect(topNavbarSource).toContain("'/director/commercial-submissions': 'Commercial Submissions Review'")
    expect(usersPageSource).toContain('updateMutation.reset()')
    expect(usersPageSource).toContain('roleMutation.reset()')
  })
})
