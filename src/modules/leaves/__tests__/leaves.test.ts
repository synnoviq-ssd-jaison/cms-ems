import { beforeEach, describe, expect, it } from 'vitest'
import routerSource from '@/app/router.tsx?raw'
import sidebarSource from '@/components/layout/Sidebar.tsx?raw'
import topNavbarSource from '@/components/layout/TopNavbar.tsx?raw'
import statusBadgeSource from '@/components/shared/StatusBadge.tsx?raw'
import leavesPageSource from '@/modules/leaves/pages/LeavesPage.tsx?raw'
import {
  LeaveModuleError,
  MOCK_LEAVE_REQUESTS,
  approveLeaveRequest,
  calculateLeaveDays,
  canApproveOrRejectLeave,
  canCancelLeaveRequest,
  canSubmitLeaveForEmployee,
  cancelLeaveRequest,
  computeLeaveSummary,
  createLeaveRequest,
  createLeaveRequestSchema,
  filterLeaveRequests,
  getLeaveStatusBadgeVariant,
  rejectLeaveRequest,
  rejectLeaveDecisionSchema,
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
  full_name: 'Director User',
}

const deptLeadUser = {
  role: 'dept_lead' as const,
  email: 'lead@example.test',
  full_name: 'Dept Lead User',
}

const mayaEmployeeUser = {
  role: 'employee' as const,
  email: 'maya.lin@cms-ems-example.test',
  full_name: 'Maya Lin',
}

const externalEmployeeUser = {
  role: 'employee' as const,
  email: 'staff@example.test',
  full_name: 'Staff User',
}

describe('leaves module', () => {
  beforeEach(() => {
    resetLeavesDemoStore()
  })

  it('calculates inclusive leave duration across valid and invalid date ranges', () => {
    expect(calculateLeaveDays('2026-12-18', '2026-12-18')).toBe(1)
    expect(calculateLeaveDays('2026-12-29', '2026-12-30')).toBe(2)
    expect(calculateLeaveDays('2026-12-30', '2027-01-02')).toBe(4)
    expect(calculateLeaveDays('2026-12-20', '2026-12-18')).toBe(0)
    expect(calculateLeaveDays('2026-02-30', '2026-03-01')).toBe(0)
    expect(calculateLeaveDays('', '2026-12-18')).toBe(0)
  })

  it('validates create and reject schemas', () => {
    expect(
      createLeaveRequestSchema.safeParse({
        employeeId: 'EMP-101',
        leaveType: 'Annual',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        reason: 'Scheduled holiday break',
      }).success,
    ).toBe(true)

    expect(
      createLeaveRequestSchema.safeParse({
        employeeId: 'EMP-101',
        leaveType: 'Annual',
        startDate: '2026-12-22',
        endDate: '2026-12-20',
        reason: 'Invalid range',
      }).success,
    ).toBe(false)

    expect(
      rejectLeaveDecisionSchema.safeParse({ decisionNote: '' }).success,
    ).toBe(false)
    expect(
      rejectLeaveDecisionSchema.safeParse({
        decisionNote: 'Release freeze window',
      }).success,
    ).toBe(true)
  })

  it('creates a new pending leave request and computes duration', () => {
    const created = createLeaveRequest(
      {
        employeeId: 'EMP-101',
        leaveType: 'Annual',
        startDate: '2027-01-05',
        endDate: '2027-01-07',
        reason: 'Family winter trip',
      },
      mayaEmployeeUser,
      MOCK_EMPLOYEES,
    )

    expect(created.id).toMatch(/^LR-/)
    expect(created.status).toBe('Pending')
    expect(created.days).toBe(3)
    expect(created.employeeId).toBe('EMP-101')
    expect(created.submittedByEmail).toBe(mayaEmployeeUser.email)

    expect(() =>
      createLeaveRequest(
        {
          employeeId: 'EMP-106', // Inactive employee
          leaveType: 'Sick',
          startDate: '2027-01-05',
          endDate: '2027-01-05',
          reason: 'Medical checkup',
        },
        directorUser,
        MOCK_EMPLOYEES,
      ),
    ).toThrow(LeaveModuleError)
  })

  it('enforces valid leave status transitions', () => {
    // LR-1001 is Pending
    const approved = approveLeaveRequest(
      'LR-1001',
      directorUser,
      'Coverage confirmed',
    )
    expect(approved.status).toBe('Approved')
    expect(approved.reviewedBy).toBe('Director User')
    expect(approved.decisionNote).toBe('Coverage confirmed')

    // Re-approving or rejecting an Approved request must fail
    expect(() => approveLeaveRequest('LR-1001', directorUser)).toThrow(
      LeaveModuleError,
    )
    expect(() =>
      rejectLeaveRequest('LR-1001', directorUser, 'Too late'),
    ).toThrow(LeaveModuleError)

    // LR-1003 is Pending -> Reject
    const rejected = rejectLeaveRequest(
      'LR-1003',
      deptLeadUser,
      'High workload',
    )
    expect(rejected.status).toBe('Rejected')
    expect(rejected.reviewedBy).toBe('Dept Lead User')

    // Rejecting or cancelling already Rejected request must fail
    expect(() => cancelLeaveRequest('LR-1003', directorUser)).toThrow(
      LeaveModuleError,
    )
  })

  it('enforces role-based authorization for approvals, submissions, and cancellations', () => {
    expect(canApproveOrRejectLeave('director')).toBe(true)
    expect(canApproveOrRejectLeave('system_manager')).toBe(true)
    expect(canApproveOrRejectLeave('dept_lead')).toBe(true)
    expect(canApproveOrRejectLeave('employee')).toBe(false)
    expect(canApproveOrRejectLeave(null)).toBe(false)

    // Employee cannot approve or reject
    expect(() => approveLeaveRequest('LR-1001', mayaEmployeeUser)).toThrow(
      /Only directors, system managers, or department leads/,
    )
    expect(() =>
      rejectLeaveRequest('LR-1001', mayaEmployeeUser, 'Not allowed'),
    ).toThrow(/Only directors, system managers, or department leads/)

    // Matched employee can submit for self, not for another employee
    expect(
      canSubmitLeaveForEmployee(mayaEmployeeUser, MOCK_EMPLOYEES[0], MOCK_EMPLOYEES),
    ).toBe(true)
    expect(
      canSubmitLeaveForEmployee(mayaEmployeeUser, MOCK_EMPLOYEES[1], MOCK_EMPLOYEES),
    ).toBe(false)
  })

  it('enforces cancellation rules for pending vs non-pending and ownership', () => {
    const employeesMap = buildEmployeesMap()
    const mayaRequest = MOCK_LEAVE_REQUESTS.find((r) => r.id === 'LR-1001')!
    const liamRequest = MOCK_LEAVE_REQUESTS.find((r) => r.id === 'LR-1003')!
    const approvedRequest = MOCK_LEAVE_REQUESTS.find((r) => r.id === 'LR-1002')!

    // Owner can cancel own pending request
    expect(
      canCancelLeaveRequest(
        mayaEmployeeUser,
        mayaRequest,
        employeesMap.get(mayaRequest.employeeId),
      ),
    ).toBe(true)

    // Maya cannot cancel Liam's pending request
    expect(
      canCancelLeaveRequest(
        mayaEmployeeUser,
        liamRequest,
        employeesMap.get(liamRequest.employeeId),
      ),
    ).toBe(false)

    // Approver can cancel pending request, but nobody can cancel Approved request
    expect(
      canCancelLeaveRequest(
        directorUser,
        liamRequest,
        employeesMap.get(liamRequest.employeeId),
      ),
    ).toBe(true)
    expect(
      canCancelLeaveRequest(
        directorUser,
        approvedRequest,
        employeesMap.get(approvedRequest.employeeId),
      ),
    ).toBe(false)

    // Self-submitted request by external demo employee can be cancelled by that submitter
    const createdByExternal = createLeaveRequest(
      {
        employeeId: 'EMP-102',
        leaveType: 'Casual',
        startDate: '2027-02-01',
        endDate: '2027-02-01',
        reason: 'Personal errand',
      },
      externalEmployeeUser,
      MOCK_EMPLOYEES,
    )
    const cancelled = cancelLeaveRequest(
      createdByExternal.id,
      externalEmployeeUser,
      employeesMap.get('EMP-102'),
    )
    expect(cancelled.status).toBe('Cancelled')
  })

  it('filters leave requests by search, department, leave type, status, and date range', () => {
    const employeesMap = buildEmployeesMap()

    const byName = filterLeaveRequests(MOCK_LEAVE_REQUESTS, employeesMap, {
      searchQuery: 'maya',
      department: 'All',
      leaveType: 'All',
      status: 'All',
      dateFrom: '',
      dateTo: '',
    })
    expect(byName.map((r) => r.id)).toEqual(['LR-1001', 'LR-1006'])

    const byId = filterLeaveRequests(MOCK_LEAVE_REQUESTS, employeesMap, {
      searchQuery: 'EMP-104',
      department: 'All',
      leaveType: 'All',
      status: 'All',
      dateFrom: '',
      dateTo: '',
    })
    expect(byId.map((r) => r.id)).toEqual(['LR-1002'])

    const byDepartmentAndStatus = filterLeaveRequests(
      MOCK_LEAVE_REQUESTS,
      employeesMap,
      {
        searchQuery: '',
        department: 'Client Operations',
        leaveType: 'All',
        status: 'Pending',
        dateFrom: '',
        dateTo: '',
      },
    )
    expect(byDepartmentAndStatus.map((r) => r.id)).toEqual(['LR-1001', 'LR-1003'])

    const byDateRange = filterLeaveRequests(MOCK_LEAVE_REQUESTS, employeesMap, {
      searchQuery: '',
      department: 'All',
      leaveType: 'Annual',
      status: 'All',
      dateFrom: '2026-12-15',
      dateTo: '2026-12-25',
    })
    expect(byDateRange.map((r) => r.id)).toEqual(['LR-1002', 'LR-1005'])
  })

  it('computes summary metrics and handles empty states accurately', () => {
    expect(computeLeaveSummary(MOCK_LEAVE_REQUESTS)).toEqual({
      total: 7,
      pending: 3,
      approved: 2,
      rejected: 1,
    })

    expect(computeLeaveSummary([])).toEqual({
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    })

    const noMatches = filterLeaveRequests(
      MOCK_LEAVE_REQUESTS,
      buildEmployeesMap(),
      {
        searchQuery: 'non-existent-employee',
        department: 'All',
        leaveType: 'All',
        status: 'All',
        dateFrom: '',
        dateTo: '',
      },
    )
    expect(noMatches).toHaveLength(0)
    expect(leavesPageSource).toContain('No leave requests submitted')
    expect(leavesPageSource).toContain('No matching leave requests')
  })

  it('uses module-specific badge variants and integrates /leaves without altering StatusBadge or exposing financial data', () => {
    expect(getLeaveStatusBadgeVariant('Pending')).toBe('warning')
    expect(getLeaveStatusBadgeVariant('Approved')).toBe('success')
    expect(getLeaveStatusBadgeVariant('Rejected')).toBe('destructive')
    expect(getLeaveStatusBadgeVariant('Cancelled')).toBe('muted')

    expect(routerSource).toContain("path: 'leaves'")
    expect(routerSource).toContain('element: <LeavesPage />')
    expect(sidebarSource).toContain("to: '/leaves'")
    expect(topNavbarSource).toContain("'/leaves': 'Leave Management'")
    expect(statusBadgeSource).not.toContain('Approved')

    const serialized = JSON.stringify(MOCK_LEAVE_REQUESTS).toLowerCase()
    for (const forbiddenTerm of ['salary', 'payroll', 'compensation', 'wage', 'bank']) {
      expect(serialized).not.toContain(forbiddenTerm)
    }
  })
})
