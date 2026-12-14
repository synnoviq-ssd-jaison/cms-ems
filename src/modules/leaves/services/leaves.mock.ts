import type { LeaveRequest, LeaveStatus, LeaveType } from '@/modules/leaves/types/leave.types'

/**
 * INTEGRATION BOUNDARY — SYNTHETIC MOCK DATA ONLY
 * ---------------------------------------------------------------------------
 * Sample leave requests linked to employees by employeeId.
 * Contains no financial, payroll, or database records.
 */

export const LEAVE_TYPE_OPTIONS: readonly LeaveType[] = [
  'Annual',
  'Sick',
  'Casual',
  'Unpaid',
]

export const LEAVE_STATUS_OPTIONS: readonly LeaveStatus[] = [
  'Pending',
  'Approved',
  'Rejected',
  'Cancelled',
]

export const MOCK_LEAVE_REQUESTS: readonly LeaveRequest[] = [
  {
    id: 'LR-1001',
    employeeId: 'EMP-101',
    leaveType: 'Casual',
    startDate: '2026-12-29',
    endDate: '2026-12-30',
    days: 2,
    reason: 'Year-end family travel and personal errands.',
    status: 'Pending',
    submittedAt: '2026-12-12',
  },
  {
    id: 'LR-1002',
    employeeId: 'EMP-104',
    leaveType: 'Annual',
    startDate: '2026-12-12',
    endDate: '2026-12-16',
    days: 5,
    reason: 'Scheduled winter vacation.',
    status: 'Approved',
    submittedAt: '2026-11-28',
    reviewedBy: 'Amina Farooq',
    reviewedAt: '2026-11-29',
    decisionNote: 'Coverage arranged with design team.',
  },
  {
    id: 'LR-1003',
    employeeId: 'EMP-102',
    leaveType: 'Sick',
    startDate: '2026-12-18',
    endDate: '2026-12-18',
    days: 1,
    reason: 'Outpatient dental follow-up appointment.',
    status: 'Pending',
    submittedAt: '2026-12-13',
  },
  {
    id: 'LR-1004',
    employeeId: 'EMP-103',
    leaveType: 'Casual',
    startDate: '2026-11-20',
    endDate: '2026-11-20',
    days: 1,
    reason: 'Personal home maintenance appointment.',
    status: 'Rejected',
    submittedAt: '2026-11-18',
    reviewedBy: 'Amina Farooq',
    reviewedAt: '2026-11-19',
    decisionNote: 'Conflicts with production release window.',
  },
  {
    id: 'LR-1005',
    employeeId: 'EMP-105',
    leaveType: 'Annual',
    startDate: '2026-12-22',
    endDate: '2026-12-24',
    days: 3,
    reason: 'Holiday travel before Christmas.',
    status: 'Pending',
    submittedAt: '2026-12-11',
  },
  {
    id: 'LR-1006',
    employeeId: 'EMP-101',
    leaveType: 'Annual',
    startDate: '2026-10-14',
    endDate: '2026-10-16',
    days: 3,
    reason: 'Autumn break.',
    status: 'Approved',
    submittedAt: '2026-10-01',
    reviewedBy: 'Jordan Patel',
    reviewedAt: '2026-10-02',
    decisionNote: 'Approved as requested.',
  },
  {
    id: 'LR-1007',
    employeeId: 'EMP-102',
    leaveType: 'Unpaid',
    startDate: '2026-11-02',
    endDate: '2026-11-03',
    days: 2,
    reason: 'Extended relocation travel.',
    status: 'Cancelled',
    submittedAt: '2026-10-25',
    decisionNote: 'Cancelled by requester after schedule change.',
  },
]
