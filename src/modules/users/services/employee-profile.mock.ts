import type {
  EmployeeAssignedTask,
  EmployeeLeaveRecord,
  EmployeeLeaveSummary,
} from '@/modules/users/types/employee.types'

/**
 * INTEGRATION BOUNDARY — SYNTHETIC MOCK DATA ONLY
 * ---------------------------------------------------------------------------
 * Synthetic assigned tasks and leave history records associated by employeeId.
 * Contains no financial, payroll, or database records.
 */

export const MOCK_EMPLOYEE_TASKS: readonly EmployeeAssignedTask[] = [
  {
    id: 'TSK-301',
    employeeId: 'EMP-101',
    title: 'Finalize Q1 client onboarding checklist',
    projectName: 'Bluepeak Energy Rollout',
    dueDate: '2026-12-18',
    priority: 'High',
    status: 'In Progress',
  },
  {
    id: 'TSK-302',
    employeeId: 'EMP-101',
    title: 'Review executive account handover brief',
    projectName: 'Northwind Logistics',
    dueDate: '2026-12-21',
    priority: 'Medium',
    status: 'Pending Review',
  },
  {
    id: 'TSK-303',
    employeeId: 'EMP-102',
    title: 'Configure CRM lead escalation stages',
    projectName: 'Vanguard Civic Portal',
    dueDate: '2026-12-16',
    priority: 'High',
    status: 'In Progress',
  },
  {
    id: 'TSK-304',
    employeeId: 'EMP-103',
    title: 'Validate workspace role permissions matrix',
    projectName: 'Crestline Platform Integration',
    dueDate: '2026-12-19',
    priority: 'Medium',
    status: 'In Progress',
  },
  {
    id: 'TSK-305',
    employeeId: 'EMP-103',
    title: 'Prepare staging release readiness notes',
    projectName: 'Harborview Portal',
    dueDate: '2026-12-23',
    priority: 'Low',
    status: 'Planned',
  },
  {
    id: 'TSK-306',
    employeeId: 'EMP-104',
    title: 'Update dashboard empty-state iconography',
    projectName: 'Internal Design System',
    dueDate: '2026-12-28',
    priority: 'Low',
    status: 'Planned',
  },
  {
    id: 'TSK-307',
    employeeId: 'EMP-105',
    title: 'Run regression checklist for employee directory',
    projectName: 'EMS Module QA',
    dueDate: '2026-12-17',
    priority: 'High',
    status: 'Pending Review',
  },
]

export const MOCK_EMPLOYEE_LEAVE_HISTORY: readonly EmployeeLeaveRecord[] = [
  {
    id: 'LVR-401',
    employeeId: 'EMP-101',
    leaveType: 'Annual',
    startDate: '2026-10-14',
    endDate: '2026-10-16',
    days: 3,
    status: 'Approved',
    reason: 'Family travel',
    reviewedBy: 'Jordan Patel',
  },
  {
    id: 'LVR-402',
    employeeId: 'EMP-101',
    leaveType: 'Casual',
    startDate: '2026-12-29',
    endDate: '2026-12-30',
    days: 2,
    status: 'Pending',
    reason: 'Year-end personal break',
  },
  {
    id: 'LVR-403',
    employeeId: 'EMP-102',
    leaveType: 'Sick',
    startDate: '2026-11-05',
    endDate: '2026-11-05',
    days: 1,
    status: 'Approved',
    reason: 'Medical appointment',
    reviewedBy: 'Jordan Patel',
  },
  {
    id: 'LVR-404',
    employeeId: 'EMP-103',
    leaveType: 'Annual',
    startDate: '2026-09-02',
    endDate: '2026-09-04',
    days: 3,
    status: 'Approved',
    reason: 'Scheduled personal leave',
    reviewedBy: 'Amina Farooq',
  },
  {
    id: 'LVR-405',
    employeeId: 'EMP-103',
    leaveType: 'Casual',
    startDate: '2026-11-20',
    endDate: '2026-11-20',
    days: 1,
    status: 'Rejected',
    reason: 'Sprint release conflict',
    reviewedBy: 'Amina Farooq',
  },
  {
    id: 'LVR-406',
    employeeId: 'EMP-104',
    leaveType: 'Annual',
    startDate: '2026-12-12',
    endDate: '2026-12-16',
    days: 5,
    status: 'Approved',
    reason: 'Winter vacation',
    reviewedBy: 'Amina Farooq',
  },
  {
    id: 'LVR-407',
    employeeId: 'EMP-104',
    leaveType: 'Sick',
    startDate: '2026-08-19',
    endDate: '2026-08-20',
    days: 2,
    status: 'Approved',
    reason: 'Recovery leave',
    reviewedBy: 'Amina Farooq',
  },
]

export const DEFAULT_ANNUAL_LEAVE_ALLOWANCE = 18

export function getTasksForEmployee(
  employeeId: string,
): readonly EmployeeAssignedTask[] {
  return MOCK_EMPLOYEE_TASKS.filter((task) => task.employeeId === employeeId)
}

export function getLeaveHistoryForEmployee(
  employeeId: string,
): readonly EmployeeLeaveRecord[] {
  return MOCK_EMPLOYEE_LEAVE_HISTORY.filter(
    (record) => record.employeeId === employeeId,
  )
}

export function getLeaveSummaryForEmployee(
  employeeId: string,
): EmployeeLeaveSummary {
  const records = getLeaveHistoryForEmployee(employeeId)
  const approvedRecords = records.filter((item) => item.status === 'Approved')
  const approvedDaysUsed = approvedRecords.reduce(
    (total, item) => total + item.days,
    0,
  )
  const pendingRequestsCount = records.filter(
    (item) => item.status === 'Pending',
  ).length
  const latestApproved = approvedRecords[0]

  return {
    annualAllowanceDays: DEFAULT_ANNUAL_LEAVE_ALLOWANCE,
    approvedDaysUsed,
    remainingDays: Math.max(0, DEFAULT_ANNUAL_LEAVE_ALLOWANCE - approvedDaysUsed),
    pendingRequestsCount,
    currentApprovedWindow: latestApproved
      ? `${latestApproved.startDate} to ${latestApproved.endDate} (${latestApproved.leaveType})`
      : undefined,
  }
}
