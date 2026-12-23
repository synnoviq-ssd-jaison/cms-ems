import type { ReviewStatus } from '@/modules/leaves/schemas/leaves.schemas'

export interface LeaveRequestFilters {
  searchQuery: string
  department: string
  leaveType: string
  status: 'all' | ReviewStatus
  dateFrom: string
  dateTo: string
}

export interface EmployeeLeaveHistoryFilters {
  searchQuery: string
  leaveType: string
  status: 'all' | ReviewStatus
  dateFrom: string
  dateTo: string
}

export interface LeaveSummaryMetrics {
  total: number
  pending: number
  approved: number
  rejected: number
}
