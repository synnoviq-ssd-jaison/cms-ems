import type {
  EmployeeLeaveStatus,
  EmployeeLeaveType,
} from '@/modules/users/types/employee.types'

export type LeaveType = EmployeeLeaveType
export type LeaveStatus = EmployeeLeaveStatus

export interface LeaveRequest {
  id: string
  employeeId: string
  leaveType: LeaveType
  startDate: string
  endDate: string
  days: number
  reason: string
  status: LeaveStatus
  submittedAt: string
  submittedByEmail?: string
  reviewedBy?: string
  reviewedAt?: string
  decisionNote?: string
}

export interface LeaveRequestFilters {
  searchQuery: string
  department: string
  leaveType: 'All' | LeaveType
  status: 'All' | LeaveStatus
  dateFrom: string
  dateTo: string
}

export interface CreateLeaveRequestInput {
  employeeId: string
  leaveType: LeaveType
  startDate: string
  endDate: string
  reason: string
}

export interface LeaveSummaryMetrics {
  total: number
  pending: number
  approved: number
  rejected: number
}

export type LeaveErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_STATUS_TRANSITION'
  | 'VALIDATION_ERROR'

export class LeaveModuleError extends Error {
  readonly code: LeaveErrorCode

  constructor(code: LeaveErrorCode, message: string) {
    super(message)
    this.name = 'LeaveModuleError'
    this.code = code
  }
}
