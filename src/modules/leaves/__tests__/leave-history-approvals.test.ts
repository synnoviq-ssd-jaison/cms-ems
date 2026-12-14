import { beforeEach, describe, expect, it } from 'vitest'
import routerSource from '@/app/router.tsx?raw'
import sidebarSource from '@/components/layout/Sidebar.tsx?raw'
import topNavbarSource from '@/components/layout/TopNavbar.tsx?raw'
import statusBadgeSource from '@/components/shared/StatusBadge.tsx?raw'
import employeeProfilePageSource from '@/modules/users/pages/EmployeeProfilePage.tsx?raw'
import leaveHistoryPageSource from '@/modules/leaves/pages/EmployeeLeaveHistoryPage.tsx?raw'
import leaveApprovalsPageSource from '@/modules/leaves/pages/LeaveApprovalsPage.tsx?raw'
import leaveDecisionDialogSource from '@/modules/leaves/components/LeaveDecisionDialog.tsx?raw'
import leaveDetailsDrawerSource from '@/modules/leaves/components/LeaveDetailsDrawerContent.tsx?raw'
import {
  LeaveModuleError,
  MOCK_LEAVE_REQUESTS,
  approveLeaveRequest,
  canReviewLeaveRequest,
  computeLeaveSummary,
  createLeaveRequest,
  filterApprovalsQueue,
  filterEmployeeLeaveHistory,
  leaveDecisionSchema,
  rejectLeaveDecisionSchema,
  rejectLeaveRequest,
  resetLeavesDemoStore,
} from '@/modules/leaves'
import { MOCK_EMPLOYEES } from '@/modules/users/services/employees.mock'
import type { Employee } from '@/modules/users/types/employee.types'

function buildEmployeesMap(): Map<string, Employee> {
  return new Map(MOCK_EMPLOYEES.map((employee) => [employee.id, employee]))
}

const directorUser = {
  role: 'director' as const,
  email: 'director@example.test',
  full_name: 'Jordan Patel',
  department: 'Operations',
}

const systemManagerUser = {
  role: 'system_manager' as const,
  email: 'sysmgr@example.test',
  full_name: 'System Manager',
  department: 'Operations',
}

const clientOpsLead = {
  role: 'dept_lead' as const,
  email: 'lead.clientops@example.test',
  full_name: 'Client Ops Lead',
  department: 'Client Operations',
}

const engineeringLead = {
  role: 'dept_lead' as const,
  email: 'lead.eng@example.test',
  full_name: 'Engineering Lead',
  department: 'Engineering',
}

const mayaDeptLead = {
  role: 'dept_lead' as const,
  email: 'maya.lin@cms-ems-example.test',
  full_name: 'Maya Lin',
  department: 'Client Operations',
}

const staffEmployee = {
  role: 'employee' as const,
  email: 'liam.carter@cms-ems-example.test',
  full_name: 'Liam Carter',
  department: 'Client Operations',
}

describe('employee leave history and leave approval management', () => {
  beforeEach(() => {
    resetLeavesDemoStore()
  })

  it('filters employee leave history by employeeId, search, type, status, and date range', () => {
    const allMaya = filterEmployeeLeaveHistory(MOCK_LEAVE_REQUESTS, 'EMP-101', {
      searchQuery: '',
      leaveType: 'All',
      status: 'All',
      dateFrom: '',
      dateTo: '',
    })
    expect(allMaya.map((r) => r.id)).toEqual(['LR-1001', 'LR-1006'])

    const searchByReviewer = filterEmployeeLeaveHistory(
      MOCK_LEAVE_REQUESTS,
      'EMP-101',
      {
        searchQuery: 'jordan',
        leaveType: 'All',
        status: 'All',
        dateFrom: '',
        dateTo: '',
      },
    )
    expect(searchByReviewer.map((r) => r.id)).toEqual(['LR-1006'])

    const filteredByTypeAndDate = filterEmployeeLeaveHistory(
      MOCK_LEAVE_REQUESTS,
      'EMP-101',
      {
        searchQuery: '',
        leaveType: 'Casual',
        status: 'Pending',
        dateFrom: '2026-12-25',
        dateTo: '2026-12-31',
      },
    )
    expect(filteredByTypeAndDate.map((r) => r.id)).toEqual(['LR-1001'])
  })

  it('computes employee leave history summaries and handles empty states', () => {
    const mayaHistory = filterEmployeeLeaveHistory(
      MOCK_LEAVE_REQUESTS,
      'EMP-101',
      {
        searchQuery: '',
        leaveType: 'All',
        status: 'All',
        dateFrom: '',
        dateTo: '',
      },
    )
    expect(computeLeaveSummary(mayaHistory)).toEqual({
      total: 2,
      pending: 1,
      approved: 1,
      rejected: 0,
    })

    const victorHistory = filterEmployeeLeaveHistory(
      MOCK_LEAVE_REQUESTS,
      'EMP-106',
      {
        searchQuery: '',
        leaveType: 'All',
        status: 'All',
        dateFrom: '',
        dateTo: '',
      },
    )
    expect(victorHistory).toHaveLength(0)
    expect(computeLeaveSummary(victorHistory)).toEqual({
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    })

    expect(leaveHistoryPageSource).toContain('No leave history recorded')
    expect(leaveHistoryPageSource).toContain('No matching leave history')
    expect(leaveApprovalsPageSource).toContain('No pending approvals')
  })

  it('scopes approval queue by reviewer role and department', () => {
    const employeesMap = buildEmployeesMap()
    const baseFilters = {
      searchQuery: '',
      department: 'All',
      leaveType: 'All' as const,
      status: 'Pending' as const,
      dateFrom: '',
      dateTo: '',
    }

    // Director and System Manager see pending requests across all departments
    const directorPending = filterApprovalsQueue(
      MOCK_LEAVE_REQUESTS,
      employeesMap,
      directorUser,
      baseFilters,
    )
    const sysMgrPending = filterApprovalsQueue(
      MOCK_LEAVE_REQUESTS,
      employeesMap,
      systemManagerUser,
      baseFilters,
    )
    expect(directorPending.map((r) => r.id)).toEqual([
      'LR-1001',
      'LR-1003',
      'LR-1005',
    ])
    expect(sysMgrPending.map((r) => r.id)).toEqual([
      'LR-1001',
      'LR-1003',
      'LR-1005',
    ])

    // Department Lead sees only pending requests within their department
    const clientOpsPending = filterApprovalsQueue(
      MOCK_LEAVE_REQUESTS,
      employeesMap,
      clientOpsLead,
      baseFilters,
    )
    expect(clientOpsPending.map((r) => r.id)).toEqual(['LR-1001', 'LR-1003'])

    const engineeringPending = filterApprovalsQueue(
      MOCK_LEAVE_REQUESTS,
      employeesMap,
      engineeringLead,
      baseFilters,
    )
    expect(engineeringPending.map((r) => r.id)).toEqual(['LR-1005'])

    // Employee role receives empty approval queue
    const employeeQueue = filterApprovalsQueue(
      MOCK_LEAVE_REQUESTS,
      employeesMap,
      staffEmployee,
      baseFilters,
    )
    expect(employeeQueue).toHaveLength(0)
  })

  it('enforces Department Lead cross-department and self-approval restrictions', () => {
    const employeesMap = buildEmployeesMap()
    const mayaPending = MOCK_LEAVE_REQUESTS.find((r) => r.id === 'LR-1001')! // Client Operations (EMP-101)
    const rachelPending = MOCK_LEAVE_REQUESTS.find((r) => r.id === 'LR-1005')! // Engineering (EMP-105)

    // Client Ops lead can review Liam's Client Ops request, not Rachel's Engineering request
    expect(
      canReviewLeaveRequest(
        clientOpsLead,
        rachelPending,
        employeesMap.get(rachelPending.employeeId),
      ),
    ).toBe(false)
    expect(() =>
      approveLeaveRequest('LR-1005', clientOpsLead, 'Cross-dept'),
    ).toThrow(LeaveModuleError)
    expect(() =>
      rejectLeaveRequest('LR-1005', clientOpsLead, 'Cross-dept'),
    ).toThrow(LeaveModuleError)

    // Maya (even as dept_lead) cannot approve or reject her own request LR-1001
    expect(
      canReviewLeaveRequest(
        mayaDeptLead,
        mayaPending,
        employeesMap.get(mayaPending.employeeId),
      ),
    ).toBe(false)
    expect(() =>
      approveLeaveRequest('LR-1001', mayaDeptLead, 'Self approve'),
    ).toThrow(/cannot approve your own/)
    expect(() =>
      rejectLeaveRequest('LR-1001', mayaDeptLead, 'Self reject'),
    ).toThrow(/cannot reject your own/)

    // Employee cannot self-approve a request they created
    const selfCreated = createLeaveRequest(
      {
        employeeId: 'EMP-102',
        leaveType: 'Casual',
        startDate: '2027-03-01',
        endDate: '2027-03-02',
        reason: 'Personal days',
      },
      staffEmployee,
      MOCK_EMPLOYEES,
    )
    expect(
      canReviewLeaveRequest(
        staffEmployee,
        selfCreated,
        employeesMap.get('EMP-102'),
      ),
    ).toBe(false)
    expect(() => approveLeaveRequest(selfCreated.id, staffEmployee)).toThrow(
      LeaveModuleError,
    )
  })

  it('validates approve confirmation and reject reason requirements in LeaveDecisionDialog', () => {
    expect(leaveDecisionSchema.safeParse({ decisionNote: '' }).success).toBe(
      true,
    )
    expect(
      rejectLeaveDecisionSchema.safeParse({ decisionNote: '  ' }).success,
    ).toBe(false)
    expect(
      rejectLeaveDecisionSchema.safeParse({
        decisionNote: 'Insufficient team coverage',
      }).success,
    ).toBe(true)

    expect(leaveDecisionDialogSource).toContain('ConfirmDialog')
    expect(leaveDecisionDialogSource).toContain('Confirm leave approval?')
    expect(leaveDecisionDialogSource).toContain('rejectLeaveDecisionSchema')
  })

  it('renders required UI structure, capacity presentation slot, and route/navigation wiring', () => {
    expect(leaveHistoryPageSource).toContain('Total Leave Requests')
    expect(leaveHistoryPageSource).toContain('Approved Leaves')
    expect(leaveHistoryPageSource).toContain('Pending Leaves')
    expect(leaveHistoryPageSource).toContain('Rejected Leaves')
    expect(leaveHistoryPageSource).toContain('to={`/employees/${employee.id}`}')

    expect(leaveApprovalsPageSource).toContain('Pending Approvals')
    expect(leaveApprovalsPageSource).toContain('Approved Requests')
    expect(leaveApprovalsPageSource).toContain('Rejected Requests')
    expect(leaveDetailsDrawerSource).toContain('Employee Capacity')

    expect(employeeProfilePageSource).toContain(
      'navigate(`/employees/${employee.id}/leaves`)',
    )

    expect(routerSource).toContain("path: 'employees/:employeeId/leaves'")
    expect(routerSource).toContain('element: <EmployeeLeaveHistoryPage />')
    expect(routerSource).toContain("path: 'leave-approvals'")
    expect(routerSource).toContain('element: <LeaveApprovalsPage />')
    expect(routerSource).toContain(
      "allowedRoles={['director', 'system_manager', 'dept_lead']}",
    )

    expect(sidebarSource).toContain("to: '/leave-approvals'")
    expect(sidebarSource).toContain('canReviewLeaves')
    expect(topNavbarSource).toContain("'/leave-approvals': 'Leave Approvals'")
    expect(topNavbarSource).toContain('Employee Leave History')
    expect(statusBadgeSource).not.toContain('Approved')
  })
})
