import type { BadgeVariant } from '@/components/ui/badge'
import type { UserProfile } from '@/modules/auth'
import type { ReviewStatus } from '@/modules/leaves/schemas/leaves.schemas'
import type { AvailabilityStatus } from '@/modules/users/services/employee-capacity.service'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

const AVAILABILITY_BADGES: Record<
  AvailabilityStatus,
  { label: string; variant: BadgeVariant }
> = {
  available: { label: 'Available', variant: 'success' },
  on_leave: { label: 'On Leave', variant: 'info' },
  at_capacity: { label: 'At Capacity', variant: 'warning' },
  inactive: { label: 'Inactive', variant: 'muted' },
}

const LEAVE_STATUS_VARIANTS: Record<ReviewStatus, BadgeVariant> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'destructive',
}

export function getAvailabilityBadge(status: AvailabilityStatus): {
  label: string
  variant: BadgeVariant
} {
  return AVAILABILITY_BADGES[status]
}

export function getLeaveStatusBadgeVariant(status: ReviewStatus): BadgeVariant {
  return LEAVE_STATUS_VARIANTS[status]
}

export function formatLeaveStatusLabel(status: ReviewStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export function getTaskPriorityBadgeVariant(priority: string): BadgeVariant {
  const normalized = priority.trim().toLowerCase()
  if (normalized === 'high' || normalized === 'urgent') return 'destructive'
  if (normalized === 'medium') return 'warning'
  return 'muted'
}

export function getTaskStatusBadgeVariant(status: string): BadgeVariant {
  const normalized = status.trim().toLowerCase()
  if (normalized === 'done' || normalized === 'completed') return 'success'
  if (normalized === 'blocked') return 'destructive'
  if (normalized === 'in_review' || normalized === 'pending_review') return 'warning'
  if (normalized === 'in_progress') return 'info'
  return 'secondary'
}

export function formatTaskLabel(value: string): string {
  return value.replace(/_/g, ' ')
}

export function canViewEmployeeLeaveDetails(
  viewer: Pick<UserProfile, 'id' | 'role' | 'email' | 'department'> | null | undefined,
  employee: Pick<EmployeeRecord, 'id' | 'email' | 'department'>,
): boolean {
  if (!viewer) {
    return false
  }
  if (viewer.role === 'director' || viewer.role === 'system_manager') {
    return true
  }
  if (
    viewer.id === employee.id ||
    viewer.email.trim().toLowerCase() === employee.email.trim().toLowerCase()
  ) {
    return true
  }
  if (viewer.role === 'dept_lead') {
    if (!viewer.department?.trim()) {
      return false
    }
    return (
      viewer.department.trim().toLowerCase() ===
      employee.department.trim().toLowerCase()
    )
  }
  return false
}

export function formatKolkataBusinessDate(isoTimestamp: string | undefined): string {
  if (!isoTimestamp) {
    return '—'
  }
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp.slice(0, 10)
  }
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}
