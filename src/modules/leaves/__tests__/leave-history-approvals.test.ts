import { describe, expect, it } from 'vitest'
import routerSource from '@/app/router.tsx?raw'
import navigationSource from '@/components/layout/navigation.ts?raw'
import topNavbarSource from '@/components/layout/TopNavbar.tsx?raw'
import statusBadgeSource from '@/components/shared/StatusBadge.tsx?raw'
import employeeProfilePageSource from '@/modules/users/pages/EmployeeProfilePage.tsx?raw'
import leaveHistoryPageSource from '@/modules/leaves/pages/EmployeeLeaveHistoryPage.tsx?raw'
import leaveApprovalsPageSource from '@/modules/leaves/pages/LeaveApprovalsPage.tsx?raw'
import leaveDecisionDialogSource from '@/modules/leaves/components/LeaveDecisionDialog.tsx?raw'
import leaveDetailsDrawerSource from '@/modules/leaves/components/LeaveDetailsDrawerContent.tsx?raw'
import type { LeaveRecord } from '@/modules/leaves/services/leaves.service'
import {
  canReviewLeaveRequest,
  computeLeaveSummary,
  filterApprovalsQueue,
  filterEmployeeLeaveHistory,
} from '@/modules/leaves/utils/leave-helpers'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

const employees: EmployeeRecord[] = [
  {
    id: 'emp-101',
    email: 'maya.lin@example.test',
    full_name: 'Maya Lin',
    role: 'dept_lead',
    department: 'Client Operations',
    daily_capacity_hrs: 8,
    is_active: true,
  },
  {
    id: 'emp-102',
    email: 'liam.carter@example.test',
    full_name: 'Liam Carter',
    role: 'employee',
    department: 'Client Operations',
    daily_capacity_hrs: 8,
    is_active: true,
  },
  {
    id: 'emp-105',
    email: 'rachel.kim@example.test',
    full_name: 'Rachel Kim',
    role: 'employee',
    department: 'Engineering',
    daily_capacity_hrs: 8,
    is_active: true,
  },
  {
    id: 'dir-1',
    email: 'jordan.patel@example.test',
    full_name: 'Jordan Patel',
    role: 'director',
    department: 'Operations',
    daily_capacity_hrs: 8,
    is_active: true,
  },
]

const employeesMap = new Map(employees.map((item) => [item.id, item]))

const leaveRecords: LeaveRecord[] = [
  {
    id: 'lv-1',
    user_id: 'emp-101',
    start_date: '2026-12-29',
    end_date: '2026-12-30',
    leave_type: 'casual',
    status: 'pending',
    approved_by: null,
    deleted_at: null,
    created_at: '2026-12-12T00:00:00Z',
    updated_at: '2026-12-12T00:00:00Z',
  },
  {
    id: 'lv-2',
    user_id: 'emp-102',
    start_date: '2026-12-18',
    end_date: '2026-12-18',
    leave_type: 'sick',
    status: 'pending',
    approved_by: null,
    deleted_at: null,
    created_at: '2026-12-13T00:00:00Z',
    updated_at: '2026-12-13T00:00:00Z',
  },
  {
    id: 'lv-3',
    user_id: 'emp-105',
    start_date: '2026-12-22',
    end_date: '2026-12-24',
    leave_type: 'annual',
    status: 'pending',
    approved_by: null,
    deleted_at: null,
    created_at: '2026-12-11T00:00:00Z',
    updated_at: '2026-12-11T00:00:00Z',
  },
  {
    id: 'lv-4',
    user_id: 'emp-101',
    start_date: '2026-10-14',
    end_date: '2026-10-16',
    leave_type: 'annual',
    status: 'approved',
    approved_by: 'dir-1',
    deleted_at: null,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-02T00:00:00Z',
  },
]

const directorViewer = {
  id: 'dir-1',
  role: 'director' as const,
  department: 'Operations',
}

const systemManagerViewer = {
  id: 'sys-1',
  role: 'system_manager' as const,
  department: 'Operations',
}

const clientOpsLeadViewer = {
  id: 'emp-101',
  role: 'dept_lead' as const,
  department: 'Client Operations',
}

const engineeringLeadViewer = {
  id: 'lead-eng',
  role: 'dept_lead' as const,
  department: 'Engineering',
}

const employeeViewer = {
  id: 'emp-102',
  role: 'employee' as const,
  department: 'Client Operations',
}

describe('employee leave history and leave approval management', () => {
  it('filters employee leave history by employee, search, type, status, and date range', () => {
    const allMaya = filterEmployeeLeaveHistory(
      leaveRecords,
      'emp-101',
      employeesMap,
      {
        searchQuery: '',
        leaveType: 'all',
        status: 'all',
        dateFrom: '',
        dateTo: '',
      },
    )
    expect(allMaya.map((r) => r.id)).toEqual(['lv-1', 'lv-4'])

    const byReviewer = filterEmployeeLeaveHistory(
      leaveRecords,
      'emp-101',
      employeesMap,
      {
        searchQuery: 'jordan',
        leaveType: 'all',
        status: 'all',
        dateFrom: '',
        dateTo: '',
      },
    )
    expect(byReviewer.map((r) => r.id)).toEqual(['lv-4'])

    const byTypeAndDate = filterEmployeeLeaveHistory(
      leaveRecords,
      'emp-101',
      employeesMap,
      {
        searchQuery: '',
        leaveType: 'casual',
        status: 'pending',
        dateFrom: '2026-12-25',
        dateTo: '2026-12-31',
      },
    )
    expect(byTypeAndDate.map((r) => r.id)).toEqual(['lv-1'])
  })

  it('computes employee leave history summaries and empty state cases', () => {
    const mayaHistory = filterEmployeeLeaveHistory(
      leaveRecords,
      'emp-101',
      employeesMap,
      {
        searchQuery: '',
        leaveType: 'all',
        status: 'all',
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

    const noHistory = filterEmployeeLeaveHistory(
      leaveRecords,
      'missing-user',
      employeesMap,
      {
        searchQuery: '',
        leaveType: 'all',
        status: 'all',
        dateFrom: '',
        dateTo: '',
      },
    )
    expect(noHistory).toHaveLength(0)
    expect(computeLeaveSummary(noHistory)).toEqual({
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
    const baseFilters = {
      searchQuery: '',
      department: 'all',
      leaveType: 'all',
      status: 'pending' as const,
      dateFrom: '',
      dateTo: '',
    }

    expect(
      filterApprovalsQueue(
        leaveRecords,
        employeesMap,
        directorViewer,
        baseFilters,
      ).map((r) => r.id),
    ).toEqual(['lv-1', 'lv-2', 'lv-3'])

    expect(
      filterApprovalsQueue(
        leaveRecords,
        employeesMap,
        systemManagerViewer,
        baseFilters,
      ).map((r) => r.id),
    ).toEqual(['lv-1', 'lv-2', 'lv-3'])

    expect(
      filterApprovalsQueue(
        leaveRecords,
        employeesMap,
        clientOpsLeadViewer,
        baseFilters,
      ).map((r) => r.id),
    ).toEqual(['lv-1', 'lv-2'])

    expect(
      filterApprovalsQueue(
        leaveRecords,
        employeesMap,
        engineeringLeadViewer,
        baseFilters,
      ).map((r) => r.id),
    ).toEqual(['lv-3'])

    expect(
      filterApprovalsQueue(
        leaveRecords,
        employeesMap,
        employeeViewer,
        baseFilters,
      ),
    ).toHaveLength(0)
  })

  it('enforces Department Lead department scope and blocks self-approval', () => {
    const mayaPending = leaveRecords[0]
    const liamPending = leaveRecords[1]
    const rachelPending = leaveRecords[2]

    expect(
      canReviewLeaveRequest(
        clientOpsLeadViewer,
        liamPending,
        employeesMap.get(liamPending.user_id),
      ),
    ).toBe(true)

    expect(
      canReviewLeaveRequest(
        clientOpsLeadViewer,
        rachelPending,
        employeesMap.get(rachelPending.user_id),
      ),
    ).toBe(false)

    expect(
      canReviewLeaveRequest(
        clientOpsLeadViewer,
        mayaPending,
        employeesMap.get(mayaPending.user_id),
      ),
    ).toBe(false)

    expect(
      canReviewLeaveRequest(
        employeeViewer,
        liamPending,
        employeesMap.get(liamPending.user_id),
      ),
    ).toBe(false)

    expect(
      canReviewLeaveRequest(
        directorViewer,
        leaveRecords[3],
        employeesMap.get(leaveRecords[3].user_id),
      ),
    ).toBe(false)
  })

  it('wires approval confirmation, rejection note validation, capacity slot, and routes', () => {
    expect(leaveDecisionDialogSource).toContain('ConfirmDialog')
    expect(leaveDecisionDialogSource).toContain('Confirm leave approval?')
    expect(leaveDecisionDialogSource).toContain('rejectFormSchema')

    expect(leaveDetailsDrawerSource).toContain('useEmployeeCapacity')
    expect(leaveDetailsDrawerSource).toContain('useLeave')
    expect(leaveDetailsDrawerSource).toContain('leave.status === \'rejected\' && leave.rejection_note')
    expect(leaveDetailsDrawerSource).toContain('whitespace-pre-wrap')

    expect(leaveHistoryPageSource).toContain(
      'await reviewLeaveMutation.mutateAsync({ leave_id: leaveId, decision, note })',
    )

    expect(leaveHistoryPageSource).toContain('Total Leave Requests')
    expect(leaveHistoryPageSource).toContain('Approved Leaves')
    expect(leaveHistoryPageSource).toContain('Pending Leaves')
    expect(leaveHistoryPageSource).toContain('Rejected Leaves')
    expect(leaveHistoryPageSource).toContain('to={`/employees/${employee.id}`}')

    expect(leaveApprovalsPageSource).toContain('useLeaves({})')
    expect(leaveApprovalsPageSource).not.toContain('usePendingLeaves')
    expect(leaveApprovalsPageSource).toContain('useReviewLeaveMutation')
    expect(leaveApprovalsPageSource).toContain('Pending Approvals')
    expect(leaveApprovalsPageSource).toContain('Approved Requests')
    expect(leaveApprovalsPageSource).toContain('Rejected Requests')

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

    expect(navigationSource).toContain("to: '/leave-approvals'")
    expect(topNavbarSource).toContain("'/leave-approvals': 'Leave Approvals'")
    expect(topNavbarSource).toContain('Employee Leave History')
    expect(statusBadgeSource).not.toContain('approved')
  })

  it('displays persisted rejection_note in Leave Details drawer and forwards note from Employee Leave History (DEF-02)', () => {
    expect(leaveDetailsDrawerSource).toContain('leave.rejection_note')
    expect(leaveDetailsDrawerSource).toContain('Rejection Reason')
    expect(leaveHistoryPageSource).toContain(
      'reviewLeaveMutation.mutateAsync({ leave_id: leaveId, decision, note })',
    )
    expect(leaveHistoryPageSource).toContain('leave.rejection_note')
  })
})
