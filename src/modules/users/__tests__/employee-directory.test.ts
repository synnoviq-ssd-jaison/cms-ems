import { beforeEach, describe, expect, it, vi } from 'vitest'
import routerSource from '@/app/router.tsx?raw'
import navigationSource from '@/components/layout/navigation.ts?raw'
import employeeDirectoryPageSource from '@/modules/users/pages/EmployeeDirectoryPage.tsx?raw'
import employeeCapacityServiceSource from '@/modules/users/services/employee-capacity.service.ts?raw'
import {
  getDirectoryEmployeeById,
  listDirectoryEmployees,
} from '@/modules/users/services/employee-capacity.service'
import type { EmployeeRecord } from '@/modules/users/types/users.types'
import {
  STANDARD_DAILY_CAPACITY_HOURS,
  STANDARD_DAILY_CAPACITY_LABEL,
  STANDARD_DAILY_CAPACITY_MINUTES,
  STANDARD_WEEKLY_CAPACITY_HOURS,
  STANDARD_WEEKLY_CAPACITY_LABEL,
  STANDARD_WEEKLY_CAPACITY_MINUTES,
  buildDirectoryDepartmentOptions,
  computeEmployeeDirectorySummary,
  filterDirectoryEmployees,
  formatCapacityDuration,
  formatDailyCapacityLabel,
  formatUserRoleLabel,
  formatWeeklyCapacityLabel,
  getCapacityWindow,
  resolveEffectiveDailyCapacityHours,
} from '@/modules/users/utils/employee-directory'

const mockOrder = vi.fn()
const mockSingle = vi.fn()
const mockSelect = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: (...args: unknown[]) => {
        mockSelect(...args)
        return {
          order: (...orderArgs: unknown[]) => mockOrder(...orderArgs),
          eq: () => ({
            single: (...singleArgs: unknown[]) => mockSingle(...singleArgs),
          }),
        }
      },
    }),
  },
}))

const sampleDirectoryEmployees: EmployeeRecord[] = [
  {
    id: 'emp-1',
    email: 'maya.lin@example.test',
    full_name: 'Maya Lin',
    role: 'dept_lead',
    department: 'Client Operations',
    daily_capacity_hrs: 8,
    is_active: true,
    created_at: '2026-01-10T00:00:00Z',
  },
  {
    id: 'emp-2',
    email: 'elena.rossi@example.test',
    full_name: 'Elena Rossi',
    role: 'employee',
    department: 'Engineering',
    daily_capacity_hrs: 6,
    is_active: true,
    created_at: '2026-02-12T00:00:00Z',
  },
  {
    id: 'emp-3',
    email: 'victor.mensah@example.test',
    full_name: 'Victor Mensah',
    role: 'employee',
    department: 'Operations',
    daily_capacity_hrs: 8,
    is_active: false,
    created_at: '2025-11-01T00:00:00Z',
  },
]

describe('employee directory backend integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockOrder.mockResolvedValue({ data: sampleDirectoryEmployees, error: null })
    mockSingle.mockResolvedValue({ data: sampleDirectoryEmployees[0], error: null })
  })

  it('lists directory employees and filters by search without querying financial columns', async () => {
    const all = await listDirectoryEmployees()
    expect(all).toHaveLength(3)
    expect(mockSelect).toHaveBeenCalledWith(
      'id, email, full_name, role, department, daily_capacity_hrs, is_active, gender_category, created_at, updated_at',
    )
    expect(employeeCapacityServiceSource).not.toContain('employee_finance_meta')
    expect(employeeCapacityServiceSource).not.toContain('salary')

    const filtered = await listDirectoryEmployees({ search: 'elena' })
    expect(filtered).toHaveLength(1)
    expect(filtered[0]?.id).toBe('emp-2')

    const detail = await getDirectoryEmployeeById('emp-1')
    expect(detail.full_name).toBe('Maya Lin')
  })

  it('propagates backend errors instead of returning fabricated employees', async () => {
    mockOrder.mockResolvedValueOnce({
      data: null,
      error: { message: 'Directory unavailable' },
    })
    await expect(listDirectoryEmployees()).rejects.toThrow('Directory unavailable')
  })

  it('computes directory summary metrics and department options from EmployeeRecord data', () => {
    expect(computeEmployeeDirectorySummary(sampleDirectoryEmployees)).toEqual({
      total: 3,
      active: 2,
      inactive: 1,
      averageDailyCapacityHrs: 7.08,
    })

    expect(computeEmployeeDirectorySummary([])).toEqual({
      total: 0,
      active: 0,
      inactive: 0,
      averageDailyCapacityHrs: 0,
    })

    const deptOptions = buildDirectoryDepartmentOptions(sampleDirectoryEmployees)
    expect(deptOptions).toEqual([
      { label: 'All departments', value: 'all' },
      { label: 'Client Operations', value: 'Client Operations' },
      { label: 'Engineering', value: 'Engineering' },
      { label: 'Operations', value: 'Operations' },
    ])
  })

  it('formats role labels and derives valid Kolkata capacity windows', () => {
    expect(formatUserRoleLabel('director')).toBe('Director')
    expect(formatUserRoleLabel('system_manager')).toBe('System Manager')
    expect(formatUserRoleLabel('dept_lead')).toBe('Department Lead')
    expect(formatUserRoleLabel('employee')).toBe('Employee')

    const todayWindow = getCapacityWindow('today', new Date('2026-12-16T06:00:00Z'))
    expect(todayWindow.workingDays).toBe(1)
    expect(todayWindow.rangeStart).toBe(todayWindow.rangeEnd)

    const sundayTodayWindow = getCapacityWindow('today', new Date('2026-12-20T06:00:00Z'))
    expect(sundayTodayWindow.workingDays).toBe(0)

    expect(
      filterDirectoryEmployees(sampleDirectoryEmployees, {
        search: 'elena',
        department: 'Engineering',
        role: 'employee',
        status: 'active',
      }),
    ).toHaveLength(1)
  })

  it('aligns standard daily/weekly capacity constants and formatters to 8h 10m/day (49h/week)', () => {
    expect(STANDARD_DAILY_CAPACITY_MINUTES).toBe(490)
    expect(STANDARD_WEEKLY_CAPACITY_MINUTES).toBe(2940)
    expect(STANDARD_DAILY_CAPACITY_HOURS).toBeCloseTo(490 / 60, 6)
    expect(STANDARD_WEEKLY_CAPACITY_HOURS).toBe(49)
    expect(STANDARD_DAILY_CAPACITY_LABEL).toBe('8h 10m/day')
    expect(STANDARD_WEEKLY_CAPACITY_LABEL).toBe('49h/week')

    expect(resolveEffectiveDailyCapacityHours(8)).toBeCloseTo(490 / 60, 6)
    expect(resolveEffectiveDailyCapacityHours(490 / 60)).toBeCloseTo(490 / 60, 6)
    expect(resolveEffectiveDailyCapacityHours(8.17)).toBeCloseTo(490 / 60, 6)
    expect(resolveEffectiveDailyCapacityHours(6)).toBe(6)

    expect(formatDailyCapacityLabel(8)).toBe('8h 10m/day')
    expect(formatDailyCapacityLabel(8.17)).toBe('8h 10m/day')
    expect(formatDailyCapacityLabel(6)).toBe('6h/day')
    expect(formatWeeklyCapacityLabel(8)).toBe('49h/week')
    expect(formatWeeklyCapacityLabel(490 / 60)).toBe('49h/week')
    expect(formatWeeklyCapacityLabel(6)).toBe('36h/week')
    expect(formatCapacityDuration(3 * (490 / 60))).toBe('24h 30m')
  })

  it('wires /employees to EmployeeDirectoryPage using real backend hooks and centralized navigation', () => {
    expect(routerSource).toContain("path: 'employees'")
    expect(routerSource).toContain('element: <EmployeeDirectoryPage />')
    expect(routerSource).toContain("path: 'director/users'")
    expect(routerSource).toContain('element: <UsersPage />')
    expect(navigationSource).toContain("to: '/employees'")
    expect(employeeDirectoryPageSource).toContain('useDirectoryEmployees')
    expect(employeeDirectoryPageSource).toContain('useEmployeeCapacity')
    expect(employeeDirectoryPageSource).not.toContain('MOCK_EMPLOYEES')
  })
})
