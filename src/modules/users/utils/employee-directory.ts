import type { FilterOption } from '@/components/shared/StatusFilter'
import { OFFICIAL_ATTENDANCE_SCHEDULE } from '@/modules/attendance/constants/attendance.constants'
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

export const STANDARD_DAILY_CAPACITY_MINUTES =
  OFFICIAL_ATTENDANCE_SCHEDULE.standardDailyTargetMinutes // 490 (8 * 60 + 10)
export const STANDARD_WEEKLY_WORKING_DAYS =
  OFFICIAL_ATTENDANCE_SCHEDULE.workingDays.length // 6 (Mon–Sat)
export const STANDARD_WEEKLY_CAPACITY_MINUTES =
  OFFICIAL_ATTENDANCE_SCHEDULE.standardWeeklyTargetMinutes // 2940 (490 * 6)
export const STANDARD_DAILY_CAPACITY_HOURS =
  STANDARD_DAILY_CAPACITY_MINUTES / 60 // 490 / 60 decimal hours
export const STANDARD_WEEKLY_CAPACITY_HOURS =
  STANDARD_WEEKLY_CAPACITY_MINUTES / 60 // 49
export const STANDARD_DAILY_CAPACITY_LABEL = '8h 10m/day'
export const STANDARD_WEEKLY_CAPACITY_LABEL = '49h/week'

const LEGACY_DEFAULT_DAILY_CAPACITY_MINUTES = 8 * 60

export interface EmployeeDirectorySummary {
  total: number
  active: number
  inactive: number
  averageDailyCapacityHrs: number
}

/**
 * Normalizes the legacy 8-hour full-time default (480 mins) from `users.daily_capacity_hrs`
 * to the official SYNNOVIQ daily shift target (490 mins = 8h 10m/day, 49h/week).
 * Custom per-employee capacities (e.g. 6h, 7h, 9h) are preserved unchanged.
 */
export function resolveEffectiveDailyCapacityHours(dailyCapacityHrs: number): number {
  if (!Number.isFinite(dailyCapacityHrs) || dailyCapacityHrs <= 0) {
    return 0
  }
  const roundedMinutes = Math.round(dailyCapacityHrs * 60)
  if (
    roundedMinutes === LEGACY_DEFAULT_DAILY_CAPACITY_MINUTES ||
    roundedMinutes === STANDARD_DAILY_CAPACITY_MINUTES ||
    Math.abs(dailyCapacityHrs - 8.17) < 0.005 ||
    Math.abs(dailyCapacityHrs - 8.16) < 0.005
  ) {
    return STANDARD_DAILY_CAPACITY_HOURS
  }
  return dailyCapacityHrs
}

export function formatCapacityDuration(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) {
    return '0h'
  }
  const totalMinutes = Math.round(hours * 60)
  const wholeHours = Math.floor(totalMinutes / 60)
  const remainingMinutes = totalMinutes % 60
  if (remainingMinutes === 0) {
    return `${wholeHours}h`
  }
  if (wholeHours === 0) {
    return `${remainingMinutes}m`
  }
  return `${wholeHours}h ${remainingMinutes}m`
}

export function formatDailyCapacityLabel(dailyCapacityHrs: number): string {
  const effectiveHours = resolveEffectiveDailyCapacityHours(dailyCapacityHrs)
  return `${formatCapacityDuration(effectiveHours)}/day`
}

export function formatWeeklyCapacityLabel(
  dailyCapacityHrs: number,
  workingDays: number = STANDARD_WEEKLY_WORKING_DAYS,
): string {
  const effectiveHours = resolveEffectiveDailyCapacityHours(dailyCapacityHrs)
  return `${formatCapacityDuration(effectiveHours * workingDays)}/week`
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
    (sum, item) => sum + resolveEffectiveDailyCapacityHours(Number(item.daily_capacity_hrs || 0)),
    0,
  )
  const averageDailyCapacityHrs =
    activeEmployees.length > 0
      ? Math.round((totalDailyHours / activeEmployees.length) * 100) / 100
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
