import type { BadgeVariant } from '@/components/ui/badge'
import type { UserProfile, UserRole } from '@/modules/auth'
import type {
  LeaveRequest,
  LeaveRequestFilters,
  LeaveStatus,
  LeaveSummaryMetrics,
} from '@/modules/leaves/types/leave.types'
import type { Employee } from '@/modules/users/types/employee.types'

const APPROVER_ROLES = new Set<UserRole>([
  'director',
  'system_manager',
  'dept_lead',
])

const LEAVE_STATUS_VARIANTS: Record<LeaveStatus, BadgeVariant> = {
  Pending: 'warning',
  Approved: 'success',
  Rejected: 'destructive',
  Cancelled: 'muted',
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

export function getLeaveStatusBadgeVariant(status: LeaveStatus): BadgeVariant {
  return LEAVE_STATUS_VARIANTS[status]
}

export function canApproveOrRejectLeave(
  role: UserRole | undefined | null,
): boolean {
  if (!role) {
    return false
  }
  return APPROVER_ROLES.has(role)
}

export function canCancelLeaveRequest(
  viewer: Pick<UserProfile, 'role' | 'email'> | null | undefined,
  request: Pick<LeaveRequest, 'status' | 'submittedByEmail'>,
  employee: Pick<Employee, 'email'> | undefined,
): boolean {
  if (!viewer || request.status !== 'Pending') {
    return false
  }
  if (canApproveOrRejectLeave(viewer.role)) {
    return true
  }
  const viewerEmail = viewer.email.trim().toLowerCase()
  if (
    request.submittedByEmail &&
    request.submittedByEmail.trim().toLowerCase() === viewerEmail
  ) {
    return true
  }
  if (employee && employee.email.trim().toLowerCase() === viewerEmail) {
    return true
  }
  return false
}

export function canSubmitLeaveForEmployee(
  viewer: Pick<UserProfile, 'role' | 'email'> | null | undefined,
  targetEmployee: Pick<Employee, 'email' | 'activeStatus'> | undefined,
  allEmployees: readonly Pick<Employee, 'email'>[],
): boolean {
  if (!viewer || !targetEmployee || targetEmployee.activeStatus !== 'Active') {
    return false
  }
  if (canApproveOrRejectLeave(viewer.role)) {
    return true
  }
  const viewerEmail = viewer.email.trim().toLowerCase()
  const viewerHasMatchingProfile = allEmployees.some(
    (item) => item.email.trim().toLowerCase() === viewerEmail,
  )
  if (!viewerHasMatchingProfile) {
    // In frontend demo mode, authenticated employees without a matching mock email
    // can still submit against active demo employees.
    return true
  }
  return targetEmployee.email.trim().toLowerCase() === viewerEmail
}

export function filterLeaveRequests(
  requests: readonly LeaveRequest[],
  employeesById: ReadonlyMap<string, Employee>,
  filters: LeaveRequestFilters,
): LeaveRequest[] {
  const query = filters.searchQuery.trim().toLowerCase()

  return requests.filter((request) => {
    const employee = employeesById.get(request.employeeId)

    if (
      filters.department !== 'All' &&
      employee?.department !== filters.department
    ) {
      return false
    }

    if (
      filters.leaveType !== 'All' &&
      request.leaveType !== filters.leaveType
    ) {
      return false
    }

    if (filters.status !== 'All' && request.status !== filters.status) {
      return false
    }

    if (filters.dateFrom && request.endDate < filters.dateFrom) {
      return false
    }

    if (filters.dateTo && request.startDate > filters.dateTo) {
      return false
    }

    if (!query) {
      return true
    }

    return (
      request.id.toLowerCase().includes(query) ||
      request.employeeId.toLowerCase().includes(query) ||
      (employee?.fullName.toLowerCase().includes(query) ?? false)
    )
  })
}

export interface EmployeeLeaveHistoryFilters {
  searchQuery: string
  leaveType: 'All' | LeaveRequest['leaveType']
  status: 'All' | LeaveStatus
  dateFrom: string
  dateTo: string
}

export function isOwnLeaveRequest(
  viewer: Pick<UserProfile, 'email'> | null | undefined,
  request: Pick<LeaveRequest, 'submittedByEmail'>,
  employee: Pick<Employee, 'email'> | undefined,
): boolean {
  if (!viewer?.email) {
    return false
  }
  const viewerEmail = viewer.email.trim().toLowerCase()
  if (
    request.submittedByEmail &&
    request.submittedByEmail.trim().toLowerCase() === viewerEmail
  ) {
    return true
  }
  if (employee && employee.email.trim().toLowerCase() === viewerEmail) {
    return true
  }
  return false
}

export function canReviewLeaveRequest(
  viewer:
    | (Pick<UserProfile, 'role'> & { email?: string; department?: string })
    | null
    | undefined,
  request: Pick<LeaveRequest, 'status' | 'submittedByEmail'>,
  employee: Pick<Employee, 'email' | 'department'> | undefined,
): boolean {
  if (!viewer || request.status !== 'Pending') {
    return false
  }
  if (!canApproveOrRejectLeave(viewer.role)) {
    return false
  }
  if (viewer.email && isOwnLeaveRequest({ email: viewer.email }, request, employee)) {
    return false
  }
  if (viewer.role === 'dept_lead' && viewer.department?.trim()) {
    if (!employee) {
      return false
    }
    return (
      employee.department.trim().toLowerCase() ===
      viewer.department.trim().toLowerCase()
    )
  }
  return true
}

export function filterEmployeeLeaveHistory(
  requests: readonly LeaveRequest[],
  employeeId: string,
  filters: EmployeeLeaveHistoryFilters,
): LeaveRequest[] {
  const query = filters.searchQuery.trim().toLowerCase()

  return requests.filter((request) => {
    if (request.employeeId !== employeeId) {
      return false
    }

    if (
      filters.leaveType !== 'All' &&
      request.leaveType !== filters.leaveType
    ) {
      return false
    }

    if (filters.status !== 'All' && request.status !== filters.status) {
      return false
    }

    if (filters.dateFrom && request.endDate < filters.dateFrom) {
      return false
    }

    if (filters.dateTo && request.startDate > filters.dateTo) {
      return false
    }

    if (!query) {
      return true
    }

    return (
      request.id.toLowerCase().includes(query) ||
      request.reason.toLowerCase().includes(query) ||
      request.leaveType.toLowerCase().includes(query) ||
      (request.reviewedBy?.toLowerCase().includes(query) ?? false)
    )
  })
}

export function filterApprovalsQueue(
  requests: readonly LeaveRequest[],
  employeesById: ReadonlyMap<string, Employee>,
  viewer:
    | (Pick<UserProfile, 'role'> & { department?: string })
    | null
    | undefined,
  filters: LeaveRequestFilters,
): LeaveRequest[] {
  if (!viewer || !canApproveOrRejectLeave(viewer.role)) {
    return []
  }

  const scopedRequests =
    viewer.role === 'dept_lead' && viewer.department?.trim()
      ? requests.filter((request) => {
          const employee = employeesById.get(request.employeeId)
          return (
            employee?.department.trim().toLowerCase() ===
            viewer.department!.trim().toLowerCase()
          )
        })
      : requests

  return filterLeaveRequests(scopedRequests, employeesById, filters)
}

export function computeLeaveSummary(
  requests: readonly LeaveRequest[],
): LeaveSummaryMetrics {
  let pending = 0
  let approved = 0
  let rejected = 0

  for (const request of requests) {
    if (request.status === 'Pending') pending += 1
    else if (request.status === 'Approved') approved += 1
    else if (request.status === 'Rejected') rejected += 1
  }

  return {
    total: requests.length,
    pending,
    approved,
    rejected,
  }
}
