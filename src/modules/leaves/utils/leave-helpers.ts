import type { BadgeVariant } from '@/components/ui/badge'
import type { FilterOption } from '@/components/shared/StatusFilter'
import type { UserProfile, UserRole } from '@/modules/auth'
import type { ReviewStatus } from '@/modules/leaves/schemas/leaves.schemas'
import type { LeaveRecord } from '@/modules/leaves/services/leaves.service'
import type {
  EmployeeLeaveHistoryFilters,
  LeaveRequestFilters,
  LeaveSummaryMetrics,
} from '@/modules/leaves/types/leave.types'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

export const LEAVE_TYPE_SUGGESTIONS = ['annual', 'sick', 'casual', 'unpaid'] as const

const APPROVER_ROLES = new Set<UserRole>([
  'director',
  'system_manager',
  'dept_lead',
])

const LEAVE_STATUS_VARIANTS: Record<ReviewStatus, BadgeVariant> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'destructive',
}

const MS_PER_DAY = 86_400_000

function parseIsoDateUtc(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const timestamp = Date.UTC(year, month - 1, day)
  const date = new Date(timestamp)
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return timestamp
}

export function calculateLeaveDays(startDate: string, endDate: string): number {
  const start = parseIsoDateUtc(startDate)
  const end = parseIsoDateUtc(endDate)
  if (start === null || end === null || end < start) {
    return 0
  }
  return Math.floor((end - start) / MS_PER_DAY) + 1
}

export function getLeaveStatusBadgeVariant(status: ReviewStatus): BadgeVariant {
  return LEAVE_STATUS_VARIANTS[status]
}

export function formatLeaveStatusLabel(status: ReviewStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export function formatLeaveTypeLabel(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return 'Leave'
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

export function formatKolkataBusinessDate(
  isoTimestamp: string | null | undefined,
): string {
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

export function buildLeaveTypeOptions(
  leaves: readonly LeaveRecord[],
): readonly FilterOption<string>[] {
  const seen = new Map<string, string>()
  for (const type of LEAVE_TYPE_SUGGESTIONS) {
    seen.set(type.toLowerCase(), type)
  }
  for (const leave of leaves) {
    const trimmed = leave.leave_type.trim()
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.set(trimmed.toLowerCase(), trimmed)
    }
  }
  return [
    { label: 'All types', value: 'all' },
    ...Array.from(seen.values()).map((value) => ({
      label: formatLeaveTypeLabel(value),
      value,
    })),
  ]
}

export function canApproveOrRejectLeave(
  role: UserRole | undefined | null,
): boolean {
  if (!role) {
    return false
  }
  return APPROVER_ROLES.has(role)
}

export function canReviewLeaveRequest(
  viewer:
    | Pick<UserProfile, 'id' | 'role' | 'department'>
    | null
    | undefined,
  leave: Pick<LeaveRecord, 'user_id' | 'status' | 'deleted_at'>,
  employee: Pick<EmployeeRecord, 'department'> | undefined,
): boolean {
  if (!viewer || leave.deleted_at !== null || leave.status !== 'pending') {
    return false
  }
  if (!canApproveOrRejectLeave(viewer.role)) {
    return false
  }
  if (viewer.id === leave.user_id) {
    return false
  }
  if (viewer.role === 'dept_lead') {
    if (!viewer.department?.trim() || !employee) {
      return false
    }
    return (
      employee.department.trim().toLowerCase() ===
      viewer.department.trim().toLowerCase()
    )
  }
  return true
}

export function canArchiveLeaveRequest(
  viewer: Pick<UserProfile, 'id' | 'role'> | null | undefined,
  leave: Pick<LeaveRecord, 'user_id' | 'status' | 'deleted_at'>,
): boolean {
  if (!viewer || leave.deleted_at !== null || leave.status !== 'pending') {
    return false
  }
  if (viewer.id === leave.user_id) {
    return true
  }
  return viewer.role === 'director' || viewer.role === 'system_manager'
}

export function filterLeaveRecords(
  leaves: readonly LeaveRecord[],
  employeesById: ReadonlyMap<string, EmployeeRecord>,
  filters: LeaveRequestFilters,
): LeaveRecord[] {
  const query = filters.searchQuery.trim().toLowerCase()

  return leaves.filter((leave) => {
    if (leave.deleted_at !== null) {
      return false
    }

    const employee = employeesById.get(leave.user_id)

    if (
      filters.department !== 'all' &&
      employee?.department !== filters.department
    ) {
      return false
    }

    if (
      filters.leaveType !== 'all' &&
      leave.leave_type.trim().toLowerCase() !==
        filters.leaveType.trim().toLowerCase()
    ) {
      return false
    }

    if (filters.status !== 'all' && leave.status !== filters.status) {
      return false
    }

    if (filters.dateFrom && leave.end_date < filters.dateFrom) {
      return false
    }

    if (filters.dateTo && leave.start_date > filters.dateTo) {
      return false
    }

    if (!query) {
      return true
    }

    return (
      leave.id.toLowerCase().includes(query) ||
      leave.user_id.toLowerCase().includes(query) ||
      (employee?.full_name.toLowerCase().includes(query) ?? false) ||
      (employee?.email.toLowerCase().includes(query) ?? false)
    )
  })
}

export function filterEmployeeLeaveHistory(
  leaves: readonly LeaveRecord[],
  employeeId: string,
  reviewersById: ReadonlyMap<string, EmployeeRecord>,
  filters: EmployeeLeaveHistoryFilters,
): LeaveRecord[] {
  const query = filters.searchQuery.trim().toLowerCase()

  return leaves.filter((leave) => {
    if (leave.deleted_at !== null || leave.user_id !== employeeId) {
      return false
    }

    if (
      filters.leaveType !== 'all' &&
      leave.leave_type.trim().toLowerCase() !==
        filters.leaveType.trim().toLowerCase()
    ) {
      return false
    }

    if (filters.status !== 'all' && leave.status !== filters.status) {
      return false
    }

    if (filters.dateFrom && leave.end_date < filters.dateFrom) {
      return false
    }

    if (filters.dateTo && leave.start_date > filters.dateTo) {
      return false
    }

    if (!query) {
      return true
    }

    const reviewerName = leave.approved_by
      ? (reviewersById.get(leave.approved_by)?.full_name ?? leave.approved_by)
      : ''

    return (
      leave.id.toLowerCase().includes(query) ||
      leave.leave_type.toLowerCase().includes(query) ||
      reviewerName.toLowerCase().includes(query)
    )
  })
}

export function filterApprovalsQueue(
  leaves: readonly LeaveRecord[],
  employeesById: ReadonlyMap<string, EmployeeRecord>,
  viewer:
    | Pick<UserProfile, 'id' | 'role' | 'department'>
    | null
    | undefined,
  filters: LeaveRequestFilters,
): LeaveRecord[] {
  if (!viewer || !canApproveOrRejectLeave(viewer.role)) {
    return []
  }

  const scoped =
    viewer.role === 'dept_lead'
      ? leaves.filter((leave) => {
          if (!viewer.department?.trim()) return false
          const employee = employeesById.get(leave.user_id)
          return (
            employee?.department.trim().toLowerCase() ===
            viewer.department.trim().toLowerCase()
          )
        })
      : leaves

  return filterLeaveRecords(scoped, employeesById, filters)
}

export function computeLeaveSummary(
  leaves: readonly LeaveRecord[],
): LeaveSummaryMetrics {
  let pending = 0
  let approved = 0
  let rejected = 0

  for (const leave of leaves) {
    if (leave.deleted_at !== null) continue
    if (leave.status === 'pending') pending += 1
    else if (leave.status === 'approved') approved += 1
    else if (leave.status === 'rejected') rejected += 1
  }

  return {
    total: pending + approved + rejected,
    pending,
    approved,
    rejected,
  }
}
