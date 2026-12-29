import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getNavItemsForRole } from '@/components/layout/navigation'
import type { LeaveRecord } from '@/modules/leaves/services/leaves.service'
import type { TaskRecord } from '@/modules/tasks/services/tasks.service'
import type { TimeLogRecord } from '@/modules/time-logs/services/time-logs.service'
import {
  inviteEmployee,
  resendEmployeeInvite,
  setUserRole,
  updateEmployeeProfile,
} from '@/modules/users/services/users.service'
import { UsersModuleError } from '@/modules/users/types/users.types'
import {
  calculateEmployeeCapacity,
  countApprovedLeaveDays,
  getDirectoryEmployeeById,
} from '@/modules/users/services/employee-capacity.service'
import employeeDirectoryPageSource from '@/modules/users/pages/EmployeeDirectoryPage.tsx?raw'
import employeeProfilePageSource from '@/modules/users/pages/EmployeeProfilePage.tsx?raw'
import { getKolkataDateBounds } from '@/modules/reports/utils/reports.utils'
import { resolveEmployeeCapacityQueryAccess } from '@/modules/users/hooks/useEmployeeDirectory'
import { getCapacityWindow } from '@/modules/users/utils/employee-directory'

const mockRpc = vi.fn()
const mockFunctionsInvoke = vi.fn()
const mockSingle = vi.fn()
const mockRequestPasswordReset = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    functions: {
      invoke: (...args: unknown[]) => mockFunctionsInvoke(...args),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: (...args: unknown[]) => mockSingle(...args),
        }),
      }),
    }),
  },
}))

vi.mock('@/modules/auth/services/auth.service', () => ({
  requestPasswordReset: (...args: unknown[]) => mockRequestPasswordReset(...args),
}))

describe('EMS QA - users, directory, capacity, and navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRpc.mockResolvedValue({ error: null })
    mockRequestPasswordReset.mockResolvedValue(undefined)
  })

  it('clips approved leaves to the selected capacity window and ignores deleted leaves', () => {
    const leaves: LeaveRecord[] = [
      {
        id: 'l-span',
        user_id: 'u-1',
        start_date: '2026-12-10',
        end_date: '2026-12-16',
        leave_type: 'annual',
        status: 'approved',
        approved_by: 'dir-1',
        deleted_at: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'l-deleted',
        user_id: 'u-1',
        start_date: '2026-12-17',
        end_date: '2026-12-18',
        leave_type: 'sick',
        status: 'approved',
        approved_by: 'dir-1',
        deleted_at: '2026-12-05T00:00:00Z',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-05T00:00:00Z',
      },
    ]

    expect(countApprovedLeaveDays(leaves, '2026-12-14', '2026-12-18')).toBe(3)
  })

  it('computes on_leave and at_capacity states and ignores deleted/ongoing logs', () => {
    const fullWeekLeave: LeaveRecord[] = [
      {
        id: 'l-full',
        user_id: 'u-1',
        start_date: '2026-12-14',
        end_date: '2026-12-18',
        leave_type: 'annual',
        status: 'approved',
        approved_by: 'dir-1',
        deleted_at: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ]

    const onLeave = calculateEmployeeCapacity({
      dailyCapacityHrs: 8,
      isActive: true,
      leaves: fullWeekLeave,
      tasks: [],
      timeLogs: [],
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })
    expect(onLeave.availabilityStatus).toBe('on_leave')
    expect(onLeave.leaveAdjustedCapacityHours).toBe(0)
    expect(onLeave.eligibleForNewTasks).toBe(false)

    const tasks = [
      { est_hours: 40, status: 'in_progress', deleted_at: null },
      { est_hours: 12, status: 'todo', deleted_at: '2026-12-14T00:00:00Z' },
    ] as TaskRecord[]

    const timeLogs = [
      { hours_spent: 5, ended_at: '2026-12-14T12:00:00Z', deleted_at: null },
      { hours_spent: null, ended_at: null, deleted_at: null },
      { hours_spent: 8, ended_at: '2026-12-14T15:00:00Z', deleted_at: '2026-12-14T16:00:00Z' },
    ] as TimeLogRecord[]

    const atCapacity = calculateEmployeeCapacity({
      dailyCapacityHrs: 8,
      isActive: true,
      leaves: [],
      tasks,
      timeLogs,
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })
    expect(atCapacity.assignedWorkloadHours).toBe(40)
    expect(atCapacity.recordedWorkingHours).toBe(5)
    expect(atCapacity.remainingCapacityHours).toBe(0)
    expect(atCapacity.availabilityStatus).toBe('at_capacity')
    expect(atCapacity.eligibleForNewTasks).toBe(false)

    const partialLeaveAvailable = calculateEmployeeCapacity({
      dailyCapacityHrs: 8,
      isActive: true,
      leaves: [
        {
          ...fullWeekLeave[0],
          start_date: '2026-12-14',
          end_date: '2026-12-14',
        },
      ],
      tasks: [{ est_hours: 10, status: 'todo', deleted_at: null }] as TaskRecord[],
      timeLogs: [],
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })
    expect(partialLeaveAvailable.availabilityStatus).toBe('available')
    expect(partialLeaveAvailable.remainingCapacityHours).toBe(22)
    expect(partialLeaveAvailable.eligibleForNewTasks).toBe(true)

    const zeroDailyCapacity = calculateEmployeeCapacity({
      dailyCapacityHrs: 0,
      isActive: true,
      leaves: [],
      tasks: [],
      timeLogs: [],
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })
    expect(zeroDailyCapacity.availabilityStatus).toBe('at_capacity')
    expect(zeroDailyCapacity.eligibleForNewTasks).toBe(false)
  })

  it('derives accurate IST week boundaries for Sunday, Monday, IST midnight, and month transitions', () => {
    // Monday in IST (2026-12-14 00:00:00 IST === 2026-12-13T18:30:00Z)
    expect(
      getKolkataDateBounds('week', undefined, undefined, new Date('2026-12-13T18:30:00Z')),
    ).toEqual({
      startDate: '2026-12-14',
      endDate: '2026-12-14',
    })

    // Just before IST midnight Monday -> Tuesday (2026-12-14 23:59:59 IST)
    expect(
      getKolkataDateBounds('week', undefined, undefined, new Date('2026-12-14T18:29:59Z')),
    ).toEqual({
      startDate: '2026-12-14',
      endDate: '2026-12-14',
    })

    // Immediately after IST midnight -> Tuesday 2026-12-15 00:00:00 IST
    const tuesdayBounds = getKolkataDateBounds(
      'week',
      undefined,
      undefined,
      new Date('2026-12-14T18:30:00Z'),
    )
    expect(tuesdayBounds).toEqual({
      startDate: '2026-12-14',
      endDate: '2026-12-15',
    })

    // Sunday in IST (2026-12-20 23:59:59 IST): Monday-Saturday are working days (6), Sunday is excluded.
    const sundayWindow = getCapacityWindow('week', new Date('2026-12-20T18:29:59Z'))
    expect(sundayWindow).toEqual({
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-20',
      workingDays: 6,
    })

    // Today preset on Sunday vs Monday & Saturday under Monday-Saturday workweek
    expect(getCapacityWindow('today', new Date('2026-12-20T06:00:00Z')).workingDays).toBe(0)
    expect(getCapacityWindow('today', new Date('2026-12-19T06:00:00Z')).workingDays).toBe(1)
    expect(getCapacityWindow('today', new Date('2026-12-14T06:00:00Z')).workingDays).toBe(1)

    // Month-crossing week (Wednesday 2026-07-01 IST -> Monday 2026-06-29)
    expect(
      getKolkataDateBounds('week', undefined, undefined, new Date('2026-07-01T04:00:00Z')),
    ).toEqual({
      startDate: '2026-06-29',
      endDate: '2026-07-01',
    })
  })

  it('enforces capacity leave/time-log query access rules and restricted UI presentation', () => {
    const target = {
      id: 'emp-target',
      email: 'target@example.test',
      department: 'Engineering',
    }

    expect(
      resolveEmployeeCapacityQueryAccess(
        { id: 'dir-1', role: 'director', email: 'd@example.test', department: 'Ops' },
        target,
      ),
    ).toEqual({ canFetchTasks: true, canFetchLeaves: true, canFetchTimeLogs: true })

    expect(
      resolveEmployeeCapacityQueryAccess(
        { id: 'sys-1', role: 'system_manager', email: 's@example.test', department: 'Ops' },
        target,
      ),
    ).toEqual({ canFetchTasks: true, canFetchLeaves: true, canFetchTimeLogs: true })

    expect(
      resolveEmployeeCapacityQueryAccess(
        { id: 'lead-eng', role: 'dept_lead', email: 'l@example.test', department: 'Engineering' },
        target,
      ),
    ).toEqual({ canFetchTasks: true, canFetchLeaves: true, canFetchTimeLogs: true })

    expect(
      resolveEmployeeCapacityQueryAccess(
        { id: 'emp-target', role: 'employee', email: 'target@example.test', department: 'Engineering' },
        target,
      ),
    ).toEqual({ canFetchTasks: true, canFetchLeaves: true, canFetchTimeLogs: true })

    expect(
      resolveEmployeeCapacityQueryAccess(
        { id: 'lead-des', role: 'dept_lead', email: 'ld@example.test', department: 'Design' },
        target,
      ),
    ).toEqual({ canFetchTasks: true, canFetchLeaves: false, canFetchTimeLogs: false })

    expect(
      resolveEmployeeCapacityQueryAccess(
        { id: 'emp-other', role: 'employee', email: 'o@example.test', department: 'Engineering' },
        target,
      ),
    ).toEqual({ canFetchTasks: true, canFetchLeaves: false, canFetchTimeLogs: false })

    expect(resolveEmployeeCapacityQueryAccess(null, target)).toEqual({
      canFetchTasks: true,
      canFetchLeaves: false,
      canFetchTimeLogs: false,
    })

    expect(resolveEmployeeCapacityQueryAccess(null, null)).toEqual({
      canFetchTasks: false,
      canFetchLeaves: false,
      canFetchTimeLogs: false,
    })

    expect(employeeProfilePageSource).toContain("canViewLeave ? `${capacity.recordedWorkingHours} hrs` : 'Restricted'")
    expect(employeeDirectoryPageSource).toContain("canViewLeaves ? capacity.approvedLeaveDays : 'Restricted'")
  })

  it('excludes Sunday from approved leave days across weekend, month, and year boundaries (DEF-EMS-05) and eliminates duplicate directory queries (DEF-EMS-06)', () => {
    const fridayToMondayLeave: LeaveRecord[] = [
      {
        id: 'l-weekend-span',
        user_id: 'u-1',
        start_date: '2026-12-18',
        end_date: '2026-12-21',
        leave_type: 'annual',
        status: 'approved',
        approved_by: 'dir-1',
        deleted_at: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ]
    // Fri (18), Sat (19), Mon (21) = 3 working days; Sun (20) excluded
    expect(countApprovedLeaveDays(fridayToMondayLeave, '2026-12-14', '2026-12-26')).toBe(3)

    // Year-crossing leave Dec 26 (Sat) to Jan 4 (Mon): excludes Dec 27 (Sun) & Jan 3 (Sun) -> 8 working days
    const yearBoundaryLeave: LeaveRecord[] = [
      {
        ...fridayToMondayLeave[0],
        id: 'l-year-span',
        start_date: '2026-12-26',
        end_date: '2027-01-04',
      },
    ]
    expect(countApprovedLeaveDays(yearBoundaryLeave, '2026-12-25', '2027-01-05')).toBe(8)

    expect(employeeDirectoryPageSource).toContain('filterDirectoryEmployees')
    expect(employeeDirectoryPageSource.match(/useDirectoryEmployees\(/g)?.length).toBe(1)
  })

  it('derives positive date bounds for week and month capacity windows', () => {
    const week = getCapacityWindow('week')
    expect(week.rangeStart <= week.rangeEnd).toBe(true)
    expect(week.workingDays).toBeGreaterThanOrEqual(1)

    const month = getCapacityWindow('month')
    expect(month.rangeStart <= month.rangeEnd).toBe(true)
    expect(month.rangeStart.endsWith('-01')).toBe(true)
    expect(month.workingDays).toBeGreaterThanOrEqual(0)
    expect(month.workingDays).toBeLessThanOrEqual(27)
  })

  it('propagates directory detail not-found and RPC errors cleanly', async () => {
    mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'Row not found' } })
    await expect(getDirectoryEmployeeById('missing-id')).rejects.toThrow('Row not found')

    mockRpc.mockResolvedValueOnce({ error: { message: 'update_user_profile_and_role failed' } })
    await expect(
      updateEmployeeProfile('director', {
        id: 'emp-1',
        full_name: 'Alice',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
      }),
    ).rejects.toMatchObject({ code: 'RPC_ERROR', message: 'update_user_profile_and_role failed' })

    mockRpc.mockResolvedValueOnce({ error: { message: 'set_user_role failed' } })
    await expect(
      setUserRole('director', { userId: 'emp-1', role: 'dept_lead' }),
    ).rejects.toMatchObject({ code: 'RPC_ERROR', message: 'set_user_role failed' })
  })

  it('extracts invite errors and handles resendEmployeeInvite and rate limits', async () => {
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: {
          json: async () => ({ error: { message: 'A user with this email already exists.' } }),
        },
      },
    })

    await expect(
      inviteEmployee('director', {
        email: 'dup@example.test',
        full_name: 'Dup User',
        role: 'employee',
        department: 'Engineering',
        daily_capacity_hrs: 8,
      }),
    ).rejects.toMatchObject({
      code: 'INVITE_ERROR',
      message: 'A user with this email already exists.',
    })

    mockFunctionsInvoke.mockResolvedValueOnce({
      data: { user: null },
      error: null,
    })

    await expect(
      inviteEmployee('director', {
        email: 'nouser@example.test',
        full_name: 'No User',
        role: 'employee',
        department: 'Engineering',
        daily_capacity_hrs: 8,
      }),
    ).rejects.toBeInstanceOf(UsersModuleError)

    await expect(resendEmployeeInvite('employee', 'a@example.test')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })

    await resendEmployeeInvite('director', '  Alice@Example.Test ')
    expect(mockRequestPasswordReset).toHaveBeenCalledWith({
      email: 'Alice@Example.Test',
      redirectTo: undefined,
    })

    mockRequestPasswordReset.mockRejectedValueOnce(new Error('Email rate limit exceeded'))
    await expect(resendEmployeeInvite('director', 'alice@example.test')).rejects.toMatchObject({
      code: 'INVITE_ERROR',
      message:
        'Email rate limit reached. Please wait a few minutes before sending another invitation email.',
    })
  })

  it('gates EMS navigation items by user role and active status', () => {
    const employeeRoutes = getNavItemsForRole('employee').map((item) => item.to)
    expect(employeeRoutes).toContain('/employees')
    expect(employeeRoutes).toContain('/leaves')
    expect(employeeRoutes).toContain('/my-time-logs')
    expect(employeeRoutes).not.toContain('/leave-approvals')
    expect(employeeRoutes).not.toContain('/director/users')
    expect(employeeRoutes).not.toContain('/time-logs')

    const leadRoutes = getNavItemsForRole('dept_lead').map((item) => item.to)
    expect(leadRoutes).toContain('/leave-approvals')
    expect(leadRoutes).toContain('/time-logs')
    expect(leadRoutes).not.toContain('/director/users')

    const directorRoutes = getNavItemsForRole('director').map((item) => item.to)
    expect(directorRoutes).toContain('/director/users')
    expect(directorRoutes).toContain('/leave-approvals')

    expect(getNavItemsForRole('director', false)).toEqual([])
    expect(getNavItemsForRole(null)).toEqual([])
  })
})
