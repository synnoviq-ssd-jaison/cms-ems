import { beforeEach, describe, expect, it, vi } from 'vitest'

let currentViewer: {
  id: string
  role: 'director' | 'system_manager' | 'dept_lead' | 'employee'
  email: string
  department: string
} | null = null

const mockListLeaves = vi.fn()
const mockListTasks = vi.fn()
const mockListTimeLogs = vi.fn()
const mockGetDirectoryEmployeeById = vi.fn()

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useMemo: <T,>(factory: () => T) => factory(),
  }
})

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: {
    queryKey: unknown[]
    queryFn: () => Promise<unknown>
    enabled?: boolean
  }) => {
    const isEnabled = options.enabled ?? true
    const rootKey = options.queryKey[0]

    if (!isEnabled) {
      return { data: undefined, isLoading: false, isError: false }
    }

    if (rootKey === 'employee-directory') {
      return {
        data: mockGetDirectoryEmployeeById(),
        isLoading: false,
        isError: false,
      }
    }
    if (rootKey === 'leaves') {
      return {
        data: mockListLeaves(),
        isLoading: false,
        isError: false,
      }
    }
    if (rootKey === 'tasks') {
      return {
        data: mockListTasks(),
        isLoading: false,
        isError: false,
      }
    }
    if (rootKey === 'time-logs') {
      return {
        data: mockListTimeLogs(),
        isLoading: false,
        isError: false,
      }
    }
    return { data: undefined, isLoading: false, isError: false }
  },
  useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock('@/modules/auth', () => ({
  useAuth: () => ({ user: currentViewer }),
}))

import { useEmployeeCapacity } from '@/modules/users/hooks/useEmployeeDirectory'

const targetEmployee = {
  id: 'emp-target',
  email: 'target@example.test',
  full_name: 'Target Employee',
  role: 'employee' as const,
  department: 'Engineering',
  daily_capacity_hrs: 8,
  is_active: true,
}

describe('useEmployeeCapacity permission-gated query execution', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetDirectoryEmployeeById.mockReturnValue(targetEmployee)
    mockListLeaves.mockReturnValue([
      {
        id: 'lv-1',
        user_id: 'emp-target',
        start_date: '2026-12-14',
        end_date: '2026-12-14',
        leave_type: 'annual',
        status: 'approved',
        approved_by: 'dir-1',
        deleted_at: null,
        created_at: '2026-12-10T00:00:00Z',
        updated_at: '2026-12-10T00:00:00Z',
      },
    ])
    mockListTasks.mockReturnValue([
      { id: 't-1', est_hours: 12, status: 'in_progress', deleted_at: null },
    ])
    mockListTimeLogs.mockReturnValue([
      { id: 'tl-1', hours_spent: 6, ended_at: '2026-12-14T10:00:00Z', deleted_at: null },
    ])
  })

  it('skips leaves and time-logs queries for restricted viewers while keeping authorized capacity', () => {
    currentViewer = {
      id: 'emp-other',
      role: 'employee',
      email: 'other@example.test',
      department: 'Engineering',
    }

    const colleagueView = useEmployeeCapacity({
      employeeId: 'emp-target',
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })

    expect(mockGetDirectoryEmployeeById).toHaveBeenCalledTimes(1)
    expect(mockListTasks).toHaveBeenCalledTimes(1)
    expect(mockListLeaves).not.toHaveBeenCalled()
    expect(mockListTimeLogs).not.toHaveBeenCalled()
    expect(colleagueView.canViewLeaveDetails).toBe(false)
    expect(colleagueView.isError).toBe(false)
    expect(colleagueView.capacity?.approvedLeaveDays).toBe(0)
    expect(colleagueView.capacity?.recordedWorkingHours).toBe(0)
    expect(colleagueView.capacity?.assignedWorkloadHours).toBe(12)
    expect(colleagueView.capacity?.remainingCapacityHours).toBe(28.83)

    vi.clearAllMocks()
    currentViewer = {
      id: 'lead-design',
      role: 'dept_lead',
      email: 'lead.design@example.test',
      department: 'Design',
    }

    const crossDeptLeadView = useEmployeeCapacity({
      employeeId: 'emp-target',
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })

    expect(mockListLeaves).not.toHaveBeenCalled()
    expect(mockListTimeLogs).not.toHaveBeenCalled()
    expect(crossDeptLeadView.canViewLeaveDetails).toBe(false)
  })

  it('executes leaves and time-logs queries for authorized viewers', () => {
    currentViewer = {
      id: 'dir-1',
      role: 'director',
      email: 'director@example.test',
      department: 'Operations',
    }

    const directorView = useEmployeeCapacity({
      employeeId: 'emp-target',
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })

    expect(mockListLeaves).toHaveBeenCalledTimes(1)
    expect(mockListTimeLogs).toHaveBeenCalledTimes(1)
    expect(mockListTasks).toHaveBeenCalledTimes(1)
    expect(directorView.canViewLeaveDetails).toBe(true)
    expect(directorView.capacity?.approvedLeaveDays).toBe(1)
    expect(directorView.capacity?.leaveAdjustedCapacityHours).toBe(32.67)
    expect(directorView.capacity?.recordedWorkingHours).toBe(6)
    expect(directorView.capacity?.remainingCapacityHours).toBe(20.67)

    vi.clearAllMocks()
    currentViewer = {
      id: 'lead-eng',
      role: 'dept_lead',
      email: 'lead.eng@example.test',
      department: 'Engineering',
    }

    const sameDeptLeadView = useEmployeeCapacity({
      employeeId: 'emp-target',
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })

    expect(mockListLeaves).toHaveBeenCalledTimes(1)
    expect(mockListTimeLogs).toHaveBeenCalledTimes(1)
    expect(sameDeptLeadView.canViewLeaveDetails).toBe(true)
  })
})
