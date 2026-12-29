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
  updateEmployeeProfileAndRole,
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
      updateEmployeeProfileAndRole('system_manager', {
        id: 'emp-1',
        full_name: 'Alice',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
        role: 'dept_lead',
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

  it('updates employee profile, gender_category, role, and active status atomically via RPC', async () => {
    await updateEmployeeProfile('director', {
      id: 'emp-1',
      full_name: 'Alice Updated',
      department: 'Design',
      daily_capacity_hrs: 6,
      is_active: true,
      gender_category: 'male',
    })

    expect(mockRpc).toHaveBeenCalledTimes(1)
    expect(mockRpc).toHaveBeenCalledWith('update_user_profile_and_role', {
      p_target_user_id: 'emp-1',
      p_full_name: 'Alice Updated',
      p_department: 'Design',
      p_daily_capacity_hrs: 6,
      p_is_active: true,
      p_update_role: false,
      p_role: null,
      p_update_gender_category: true,
      p_gender_category: 'male',
    })

    mockRpc.mockClear()
    await updateEmployeeProfileAndRole('director', {
      id: 'emp-1',
      full_name: 'Alice Lead',
      department: 'Operations',
      daily_capacity_hrs: 7,
      is_active: true,
      role: 'dept_lead',
      gender_category: null,
    })

    expect(mockRpc).toHaveBeenCalledTimes(1)
    expect(mockRpc).toHaveBeenCalledWith('update_user_profile_and_role', {
      p_target_user_id: 'emp-1',
      p_full_name: 'Alice Lead',
      p_department: 'Operations',
      p_daily_capacity_hrs: 7,
      p_is_active: true,
      p_update_role: true,
      p_role: 'dept_lead',
      p_update_gender_category: true,
      p_gender_category: null,
    })

    mockRpc.mockClear()
    await setUserRole('director', { userId: 'emp-1', role: 'dept_lead' })
    expect(mockRpc).toHaveBeenCalledWith('set_user_role', {
      target: 'emp-1',
      new_role: 'dept_lead',
    })

    mockRpc.mockClear()
    await toggleEmployeeActive('director', syntheticEmployees[0], false)
    expect(mockRpc).toHaveBeenCalledTimes(1)
    expect(mockRpc).toHaveBeenCalledWith('update_user_profile_and_role', {
      p_target_user_id: 'emp-1',
      p_full_name: 'Alice Synthetic',
      p_department: 'Engineering',
      p_daily_capacity_hrs: 8,
      p_is_active: false,
      p_update_role: false,
      p_role: null,
      p_update_gender_category: false,
      p_gender_category: null,
    })
  })

  it('maps RPC authorization, validation, and missing-user errors cleanly', async () => {
    mockRpc.mockResolvedValueOnce({
      error: { code: '42501', message: 'Only active directors can update employee profiles and roles.' },
    })
    await expect(
      updateEmployeeProfileAndRole('director', {
        id: 'emp-1',
        full_name: 'Alice',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
        role: 'dept_lead',
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })

    mockRpc.mockResolvedValueOnce({
      error: { code: '22023', message: 'Invalid role.' },
    })
    await expect(
      updateEmployeeProfileAndRole('director', {
        id: 'emp-1',
        full_name: 'Alice',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
        role: 'dept_lead',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })

    mockRpc.mockResolvedValueOnce({
      error: { code: 'P0002', message: 'Target employee not found.' },
    })
    await expect(
      updateEmployeeProfileAndRole('director', {
        id: 'missing',
        full_name: 'Alice',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
        role: 'dept_lead',
      }),
    ).rejects.toMatchObject({ code: 'RPC_ERROR', message: 'Target employee not found.' })
  })

  it('executes profile and role edits in a single atomic call with zero partial-failure state (DEF-EMS-08)', async () => {
    const updateProfileAndRole = vi.fn().mockResolvedValue(undefined)

    const unchanged = await executeEmployeeEdit({
      employee: syntheticEmployees[0],
      values: {
        full_name: 'Alice Synthetic',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
      },
      nextRole: 'employee',
      updateProfileAndRole,
    })
    expect(unchanged.status).toBe('unchanged')
    expect(updateProfileAndRole).not.toHaveBeenCalled()

    const full = await executeEmployeeEdit({
      employee: syntheticEmployees[0],
      values: {
        full_name: 'Alice Lead',
        department: 'Operations',
        daily_capacity_hrs: 7,
        is_active: true,
      },
      nextRole: 'dept_lead',
      updateProfileAndRole,
    })
    expect(full).toMatchObject({
      status: 'updated',
      profileUpdated: true,
      roleUpdated: true,
      updatedEmployee: {
        id: 'emp-1',
        full_name: 'Alice Lead',
        department: 'Operations',
        daily_capacity_hrs: 7,
        is_active: true,
        role: 'dept_lead',
      },
    })
    expect(updateProfileAndRole).toHaveBeenCalledTimes(1)
    expect(updateProfileAndRole).toHaveBeenCalledWith({
      id: 'emp-1',
      full_name: 'Alice Lead',
      department: 'Operations',
      daily_capacity_hrs: 7,
      is_active: true,
      role: 'dept_lead',
    })

    updateProfileAndRole.mockClear()
    const roleOnly = await executeEmployeeEdit({
      employee: syntheticEmployees[0],
      values: {
        full_name: 'Alice Synthetic',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
      },
      nextRole: 'system_manager',
      updateProfileAndRole,
    })
    expect(roleOnly).toMatchObject({
      status: 'updated',
      profileUpdated: false,
      roleUpdated: true,
      updatedEmployee: { role: 'system_manager' },
    })
    expect(updateProfileAndRole).toHaveBeenCalledTimes(1)
    expect(updateProfileAndRole).toHaveBeenCalledWith({
      id: 'emp-1',
      full_name: 'Alice Synthetic',
      department: 'Engineering',
      daily_capacity_hrs: 8,
      is_active: true,
      role: 'system_manager',
    })

    updateProfileAndRole.mockRejectedValueOnce(new Error('Invalid role'))
    await expect(
      executeEmployeeEdit({
        employee: syntheticEmployees[0],
        values: {
          full_name: 'Alice Fail',
          department: 'Operations',
          daily_capacity_hrs: 7,
          is_active: true,
        },
        nextRole: 'dept_lead',
        updateProfileAndRole,
      }),
    ).rejects.toThrow('Invalid role')
    expect(updateProfileAndRole).toHaveBeenCalledTimes(2)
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
    expect(usersPageSource).toContain('updateProfileAndRoleMutation.reset()')
    expect(usersPageSource).not.toContain('partial_failure')
  })
})
