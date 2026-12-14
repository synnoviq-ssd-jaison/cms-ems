import type { BadgeVariant } from '@/components/ui/badge'
import type { UserProfile } from '@/modules/auth'
import type {
  Employee,
  EmployeeLeaveStatus,
  EmployeeTaskPriority,
  EmployeeTaskStatus,
} from '@/modules/users/types/employee.types'

const STANDARD_WORKDAY_HOURS = 8

const AUTHORIZED_LEAVE_VIEW_ROLES = new Set([
  'director',
  'system_manager',
  'dept_lead',
])

const LEAVE_STATUS_BADGE_VARIANTS: Record<EmployeeLeaveStatus, BadgeVariant> = {
  Approved: 'success',
  Pending: 'warning',
  Rejected: 'destructive',
  Cancelled: 'muted',
}

const TASK_PRIORITY_BADGE_VARIANTS: Record<EmployeeTaskPriority, BadgeVariant> = {
  High: 'destructive',
  Medium: 'warning',
  Low: 'muted',
}

const TASK_STATUS_BADGE_VARIANTS: Record<EmployeeTaskStatus, BadgeVariant> = {
  'In Progress': 'info',
  'Pending Review': 'warning',
  Planned: 'secondary',
}

export function formatDailyWorkingCapacity(capacityPercent: number): {
  hoursPerDay: number
  label: string
} {
  const clamped = Math.min(100, Math.max(0, capacityPercent))
  const hoursPerDay = Math.round((clamped / 100) * STANDARD_WORKDAY_HOURS * 10) / 10
  return {
    hoursPerDay,
    label: `${hoursPerDay} hrs/day (${clamped}%)`,
  }
}

export function canViewEmployeeLeaveDetails(
  viewer: Pick<UserProfile, 'role' | 'email'> | null | undefined,
  employee: Pick<Employee, 'email'>,
): boolean {
  if (!viewer) {
    return false
  }
  if (AUTHORIZED_LEAVE_VIEW_ROLES.has(viewer.role)) {
    return true
  }
  return viewer.email.trim().toLowerCase() === employee.email.trim().toLowerCase()
}

export function getLeaveStatusBadgeVariant(
  status: EmployeeLeaveStatus,
): BadgeVariant {
  return LEAVE_STATUS_BADGE_VARIANTS[status]
}

export function getTaskPriorityBadgeVariant(
  priority: EmployeeTaskPriority,
): BadgeVariant {
  return TASK_PRIORITY_BADGE_VARIANTS[priority]
}

export function getTaskStatusBadgeVariant(
  status: EmployeeTaskStatus,
): BadgeVariant {
  return TASK_STATUS_BADGE_VARIANTS[status]
}
