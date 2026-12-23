import type { FilterOption } from '@/components/shared/StatusFilter'
import type { UserRole } from '@/modules/auth'
import {
  countCompanyWorkingDays,
  getKolkataDateBounds,
} from '@/modules/reports/utils/reports.utils'
import type { DirectoryFilters } from '@/modules/users/services/employee-capacity.service'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

export type DirectoryRoleFilter = 'all' | UserRole
export type DirectoryStatusFilter = 'all' | 'active' | 'inactive'
export type CapacityWindowPreset = 'today' | 'week' | 'month'

export interface EmployeeDirectorySummary {
  total: number
  active: number
  inactive: number
  averageDailyCapacityHrs: number
}

const ROLE_LABELS: Record<UserRole, string> = {
  director: 'Director',
  system_manager: 'System Manager',
  dept_lead: 'Department Lead',
  employee: 'Employee',
}

export function formatUserRoleLabel(role: UserRole): string {
  return ROLE_LABELS[role] ?? role
}

export function buildDirectoryDepartmentOptions(
  employees: readonly EmployeeRecord[],
): readonly FilterOption<string>[] {
  const unique = Array.from(
    new Set(employees.map((employee) => employee.department.trim()).filter(Boolean)),
  ).sort()

  return [
    { label: 'All departments', value: 'all' },
    ...unique.map((department) => ({ label: department, value: department })),
  ]
}

export function computeEmployeeDirectorySummary(
  employees: readonly EmployeeRecord[],
): EmployeeDirectorySummary {
  const activeEmployees = employees.filter((employee) => employee.is_active)
  const inactive = employees.length - activeEmployees.length
  const totalDailyHours = activeEmployees.reduce(
    (sum, item) => sum + Number(item.daily_capacity_hrs || 0),
    0,
  )
  const averageDailyCapacityHrs =
    activeEmployees.length > 0
      ? Math.round((totalDailyHours / activeEmployees.length) * 10) / 10
      : 0

  return {
    total: employees.length,
    active: activeEmployees.length,
    inactive,
    averageDailyCapacityHrs,
  }
}

export function filterDirectoryEmployees(
  employees: readonly EmployeeRecord[],
  filters: DirectoryFilters = {},
): EmployeeRecord[] {
  const search = filters.search?.trim().toLowerCase()
  return employees.filter((item) => {
    if (filters.department && filters.department !== 'all' && item.department !== filters.department) {
      return false
    }
    if (filters.role && filters.role !== 'all' && item.role !== filters.role) {
      return false
    }
    if (filters.status === 'active' && !item.is_active) {
      return false
    }
    if (filters.status === 'inactive' && item.is_active) {
      return false
    }
    if (
      search &&
      !item.full_name.toLowerCase().includes(search) &&
      !item.email.toLowerCase().includes(search)
    ) {
      return false
    }
    return true
  })
}

export function getCapacityWindow(
  preset: CapacityWindowPreset,
  now: Date = new Date(),
): {
  rangeStart: string
  rangeEnd: string
  workingDays: number
} {
  const bounds = getKolkataDateBounds(preset, undefined, undefined, now)
  const workingDays = countCompanyWorkingDays(bounds.startDate, bounds.endDate)

  return {
    rangeStart: bounds.startDate,
    rangeEnd: bounds.endDate,
    workingDays,
  }
}
