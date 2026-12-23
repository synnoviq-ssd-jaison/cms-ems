import { beforeEach, describe, expect, it, vi } from 'vitest'
import dashboardPageSource from '@/modules/dashboard/pages/DashboardPage.tsx?raw'
import topNavbarSource from '@/components/layout/TopNavbar.tsx?raw'
import employeeProfilePageSource from '@/modules/users/pages/EmployeeProfilePage.tsx?raw'
import attendanceWidgetSource from '@/modules/attendance/components/AttendanceTimerWidget.tsx?raw'
import attendanceProfileTabSource from '@/modules/attendance/components/AttendanceProfileTab.tsx?raw'
import attendanceAdapterSource from '@/modules/attendance/services/attendance.adapter.ts?raw'
import attendanceServiceSource from '@/modules/attendance/services/attendance.service.ts?raw'
import attendanceHooksSource from '@/modules/attendance/hooks/useAttendance.ts?raw'
import statusBadgeSource from '@/components/shared/StatusBadge.tsx?raw'
import {
  resetAttendanceAdapter,
  setAttendanceAdapter,
} from '@/modules/attendance/services/attendance.adapter'
import {
  createFixtureMonthlyCalendar,
  createFixtureProfileSnapshot,
  createFixtureSession,
} from '@/modules/attendance/services/attendance.fixtures'

let currentViewer: {
  id: string
  role: 'director' | 'system_manager' | 'dept_lead' | 'employee'
  email: string
  department: string
  is_active: boolean
} | null = null

let lastQueryOptions: {
  queryKey: readonly unknown[]
  enabled?: boolean
  queryFn?: () => Promise<unknown>
} | null = null

const mockUseQuery = vi.fn(
  (options: {
    queryKey: readonly unknown[]
    enabled?: boolean
    queryFn?: () => Promise<unknown>
  }): {
    data: unknown
    isLoading: boolean
    isError: boolean
    isFetching: boolean
    error: unknown
    refetch: ReturnType<typeof vi.fn>
  } => {
    lastQueryOptions = options
    if (options.enabled === false) {
      return {
        data: undefined,
        isLoading: false,
        isError: false,
        isFetching: false,
        error: null,
        refetch: vi.fn(),
      }
    }
    return {
      data: undefined,
      isLoading: true,
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    }
  },
)

const mockSetQueryData = vi.fn()
const mockInvalidateQueries = vi.fn()

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useEffect: vi.fn(),
    useState: <T,>(initial: T | (() => T)) => [
      typeof initial === 'function' ? (initial as () => T)() : initial,
      vi.fn(),
    ],
  }
})

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: readonly unknown[]; enabled?: boolean; queryFn?: () => Promise<unknown> }) =>
    mockUseQuery(options),
  useMutation: (options: {
    mutationFn: (arg?: unknown) => Promise<unknown>
    onSuccess?: (res: unknown) => void
  }) => ({
    isPending: false,
    mutateAsync: async (arg?: unknown) => {
      const result = await options.mutationFn(arg)
      options.onSuccess?.(result)
      return result
    },
  }),
  useQueryClient: () => ({
    setQueryData: mockSetQueryData,
    invalidateQueries: mockInvalidateQueries,
  }),
}))

vi.mock('@/modules/auth', () => ({
  useAuth: () => ({ user: currentViewer }),
}))

import {
  ATTENDANCE_QUERY_KEYS,
  useAttendanceCheckInMutation,
  useEmployeeAttendanceSnapshot,
  useEmployeeMonthlyCalendar,
  useMyAttendanceSession,
} from '@/modules/attendance/hooks/useAttendance'

const targetEmployee = {
  id: 'emp-target',
  email: 'target@example.test',
  department: 'Engineering',
}

describe('attendance hooks, query gating, and error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetAttendanceAdapter()
    lastQueryOptions = null
    currentViewer = {
      id: 'emp-target',
      role: 'employee',
      email: 'target@example.test',
      department: 'Engineering',
      is_active: true,
    }
  })

  it('disables queries cleanly and suppresses stale cached data when backend adapter is unconfigured', () => {
    mockUseQuery.mockImplementationOnce(() => ({
      data: createFixtureSession(),
      isLoading: false,
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    }))
    const selfQuery = useMyAttendanceSession()
    expect(selfQuery.isUnavailable).toBe(true)
    expect(selfQuery.isBackendConfigured).toBe(false)
    expect(selfQuery.data).toBeUndefined()

    const snapshotQuery = useEmployeeAttendanceSnapshot(targetEmployee)
    expect(snapshotQuery.isUnavailable).toBe(true)
    expect(snapshotQuery.data).toBeUndefined()
    expect(lastQueryOptions?.enabled).toBe(false)

    const calendarQuery = useEmployeeMonthlyCalendar(targetEmployee, 2026, 12)
    expect(calendarQuery.isUnavailable).toBe(true)
    expect(calendarQuery.data).toBeUndefined()
    expect(lastQueryOptions?.enabled).toBe(false)
  })

  it('gates employee snapshot and calendar queries by RBAC and scopes cache keys per employee', () => {
    setAttendanceAdapter({
      isConfigured: true,
      contractVersion: 'test-v1',
      getMyLiveSession: vi.fn().mockResolvedValue(createFixtureSession()),
      getEmployeeAttendanceSnapshot: vi.fn().mockResolvedValue(createFixtureProfileSnapshot()),
      getEmployeeMonthlyCalendar: vi.fn().mockResolvedValue(createFixtureMonthlyCalendar()),
      checkIn: vi.fn(),
      startBreak: vi.fn(),
      startAuthorizedPause: vi.fn(),
      resumeShift: vi.fn(),
      checkOut: vi.fn(),
    })

    // Colleague employee denied
    currentViewer = {
      id: 'emp-colleague',
      role: 'employee',
      email: 'colleague@example.test',
      department: 'Engineering',
      is_active: true,
    }
    const restrictedSnapshot = useEmployeeAttendanceSnapshot(targetEmployee)
    expect(restrictedSnapshot.canView).toBe(false)
    expect(lastQueryOptions?.enabled).toBe(false)

    const restrictedCalendar = useEmployeeMonthlyCalendar(targetEmployee, 2026, 12)
    expect(restrictedCalendar.canView).toBe(false)
    expect(lastQueryOptions?.enabled).toBe(false)

    // Director allowed with employee-scoped query keys
    currentViewer = {
      id: 'dir-1',
      role: 'director',
      email: 'director@example.test',
      department: 'Operations',
      is_active: true,
    }
    const dirSnapshot = useEmployeeAttendanceSnapshot(targetEmployee)
    expect(dirSnapshot.canView).toBe(true)
    expect(lastQueryOptions?.enabled).toBe(true)
    expect(lastQueryOptions?.queryKey).toEqual(
      ATTENDANCE_QUERY_KEYS.employeeSnapshot('emp-target'),
    )

    const dirCalendar = useEmployeeMonthlyCalendar(targetEmployee, 2026, 12)
    expect(dirCalendar.canView).toBe(true)
    expect(lastQueryOptions?.enabled).toBe(true)
    expect(lastQueryOptions?.queryKey).toEqual(
      ATTENDANCE_QUERY_KEYS.employeeCalendar('emp-target', 2026, 12),
    )
  })

  it('reconciles server-confirmed state on mutation success and leaves cache untouched on error', async () => {
    const serverSession = createFixtureSession({
      employeeId: 'emp-target',
      shiftState: 'active',
    })
    const checkIn = vi.fn().mockResolvedValueOnce({
      session: serverSession,
      event: null,
      serverTime: serverSession.serverTime,
    })
    setAttendanceAdapter({
      isConfigured: true,
      contractVersion: 'test-v1',
      getMyLiveSession: vi.fn(),
      getEmployeeAttendanceSnapshot: vi.fn(),
      getEmployeeMonthlyCalendar: vi.fn(),
      checkIn,
      startBreak: vi.fn(),
      startAuthorizedPause: vi.fn(),
      resumeShift: vi.fn(),
      checkOut: vi.fn(),
    })

    const mutation = useAttendanceCheckInMutation()
    await mutation.mutateAsync()
    expect(mockSetQueryData).toHaveBeenCalledWith(
      ATTENDANCE_QUERY_KEYS.mySession('emp-target'),
      serverSession,
    )
    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ['attendance', 'employee', 'emp-target'],
    })

    // Mismatched employee payload must NOT pollute the authenticated user's cache entry
    vi.clearAllMocks()
    checkIn.mockResolvedValueOnce({
      session: createFixtureSession({ employeeId: 'emp-wrong-user', shiftState: 'active' }),
      event: null,
      serverTime: serverSession.serverTime,
    })
    await mutation.mutateAsync()
    expect(mockSetQueryData).not.toHaveBeenCalled()
    expect(mockInvalidateQueries).not.toHaveBeenCalled()

    // On mutation failure, cache must NOT be falsely updated
    vi.clearAllMocks()
    checkIn.mockRejectedValueOnce(new Error('Shift already started'))
    await expect(mutation.mutateAsync()).rejects.toThrow('Shift already started')
    expect(mockSetQueryData).not.toHaveBeenCalled()
    expect(mockInvalidateQueries).not.toHaveBeenCalled()
  })
})

describe('attendance UI integration and safety invariants', () => {
  it('wires widget into DashboardPage, indicator into TopNavbar, and Attendance tab into EmployeeProfilePage', () => {
    expect(dashboardPageSource).toContain('<AttendanceTimerWidget />')
    expect(topNavbarSource).toContain('<AttendanceNavbarIndicator />')
    expect(employeeProfilePageSource).toContain('<AttendanceProfileTab employee={employee} />')
    expect(employeeProfilePageSource).toContain('<EmployeeProfileContent key={employee.id} employee={employee} />')
    expect(employeeProfilePageSource).toContain("searchParams.get('tab') === 'attendance' ? 'attendance' : 'overview'")
    expect(employeeProfilePageSource).toContain('Gender Category')
    expect(employeeProfilePageSource).toContain('Lunch Break Slot')
    expect(attendanceWidgetSource).toContain('actionInFlightRef')
    expect(statusBadgeSource).not.toContain('approved')
    expect(statusBadgeSource).not.toContain('Approved')
  })

  it('keeps test fixtures strictly isolated from production attendance modules', () => {
    for (const source of [
      attendanceWidgetSource,
      attendanceProfileTabSource,
      attendanceAdapterSource,
      attendanceServiceSource,
      attendanceHooksSource,
    ]) {
      expect(source).not.toContain('attendance.fixtures')
    }
  })

  it('cleans up server-anchored timer intervals and visibility/focus/online listeners on unmount', () => {
    expect(attendanceHooksSource).toContain('window.clearInterval(intervalId)')
    expect(attendanceHooksSource).toContain("document.removeEventListener('visibilitychange'")
    expect(attendanceHooksSource).toContain("window.removeEventListener('focus'")
    expect(attendanceHooksSource).toContain("window.removeEventListener('online'")
  })
})
