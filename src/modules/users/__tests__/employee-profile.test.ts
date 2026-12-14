import { beforeEach, describe, expect, it } from 'vitest'
import routerSource from '@/app/router.tsx?raw'
import statusBadgeSource from '@/components/shared/StatusBadge.tsx?raw'
import employeeDirectoryPageSource from '@/modules/users/pages/EmployeeDirectoryPage.tsx?raw'
import employeeProfilePageSource from '@/modules/users/pages/EmployeeProfilePage.tsx?raw'
import { MOCK_EMPLOYEES } from '@/modules/users/services/employees.mock'
import {
  assignEmployeeSampleRole,
  getEmployeeById,
  resetEmployeeDemoStore,
  saveEmployeeProfile,
} from '@/modules/users/services/employees.store'
import {
  DEFAULT_ANNUAL_LEAVE_ALLOWANCE,
  MOCK_EMPLOYEE_LEAVE_HISTORY,
  MOCK_EMPLOYEE_TASKS,
  getLeaveHistoryForEmployee,
  getLeaveSummaryForEmployee,
  getTasksForEmployee,
} from '@/modules/users/services/employee-profile.mock'
import {
  canViewEmployeeLeaveDetails,
  formatDailyWorkingCapacity,
  getLeaveStatusBadgeVariant,
  getTaskPriorityBadgeVariant,
  getTaskStatusBadgeVariant,
} from '@/modules/users/utils/employee-profile'

describe('employee profile', () => {
  beforeEach(() => {
    resetEmployeeDemoStore()
  })

  it('formats daily working capacity in hours/day and percentage', () => {
    expect(formatDailyWorkingCapacity(100)).toEqual({
      hoursPerDay: 8,
      label: '8 hrs/day (100%)',
    })
    expect(formatDailyWorkingCapacity(90)).toEqual({
      hoursPerDay: 7.2,
      label: '7.2 hrs/day (90%)',
    })
    expect(formatDailyWorkingCapacity(0)).toEqual({
      hoursPerDay: 0,
      label: '0 hrs/day (0%)',
    })
  })

  it('enforces leave detail visibility by role and self-ownership', () => {
    const targetEmployee = MOCK_EMPLOYEES[0] // maya.lin@cms-ems-example.test

    expect(
      canViewEmployeeLeaveDetails(
        { role: 'director', email: 'director@example.test' },
        targetEmployee,
      ),
    ).toBe(true)
    expect(
      canViewEmployeeLeaveDetails(
        { role: 'system_manager', email: 'sys@example.test' },
        targetEmployee,
      ),
    ).toBe(true)
    expect(
      canViewEmployeeLeaveDetails(
        { role: 'dept_lead', email: 'lead@example.test' },
        targetEmployee,
      ),
    ).toBe(true)
    expect(
      canViewEmployeeLeaveDetails(
        { role: 'employee', email: 'MAYA.LIN@cms-ems-example.test' },
        targetEmployee,
      ),
    ).toBe(true)
    expect(
      canViewEmployeeLeaveDetails(
        { role: 'employee', email: 'colleague@cms-ems-example.test' },
        targetEmployee,
      ),
    ).toBe(false)
    expect(canViewEmployeeLeaveDetails(null, targetEmployee)).toBe(false)
  })

  it('resolves module-specific badge variants for leave and task statuses', () => {
    expect(getLeaveStatusBadgeVariant('Approved')).toBe('success')
    expect(getLeaveStatusBadgeVariant('Pending')).toBe('warning')
    expect(getLeaveStatusBadgeVariant('Rejected')).toBe('destructive')
    expect(getLeaveStatusBadgeVariant('Cancelled')).toBe('muted')

    expect(getTaskPriorityBadgeVariant('High')).toBe('destructive')
    expect(getTaskPriorityBadgeVariant('Medium')).toBe('warning')
    expect(getTaskPriorityBadgeVariant('Low')).toBe('muted')

    expect(getTaskStatusBadgeVariant('In Progress')).toBe('info')
    expect(getTaskStatusBadgeVariant('Pending Review')).toBe('warning')
    expect(getTaskStatusBadgeVariant('Planned')).toBe('secondary')
  })

  it('returns synthetic tasks, leave history, and balances including empty states', () => {
    const mayaTasks = getTasksForEmployee('EMP-101')
    expect(mayaTasks).toHaveLength(2)

    const victorTasks = getTasksForEmployee('EMP-106')
    expect(victorTasks).toHaveLength(0)

    const noahLeaves = getLeaveHistoryForEmployee('EMP-104')
    expect(noahLeaves).toHaveLength(2)
    expect(getLeaveSummaryForEmployee('EMP-104')).toEqual({
      annualAllowanceDays: DEFAULT_ANNUAL_LEAVE_ALLOWANCE,
      approvedDaysUsed: 7,
      remainingDays: DEFAULT_ANNUAL_LEAVE_ALLOWANCE - 7,
      pendingRequestsCount: 0,
      currentApprovedWindow: '2026-12-12 to 2026-12-16 (Annual)',
    })

    expect(getLeaveHistoryForEmployee('EMP-106')).toHaveLength(0)
  })

  it('persists profile edits and sample role changes in shared demo store until reset', () => {
    const created = saveEmployeeProfile({
      profileName: 'Jordan Rivera',
      department: 'Engineering',
      capacity: 75,
      activeStatus: 'Active',
    })
    expect(created).not.toBeNull()
    expect(getEmployeeById(created!.id)?.fullName).toBe('Jordan Rivera')

    assignEmployeeSampleRole(created!.id, 'manager_sample')
    expect(getEmployeeById(created!.id)?.sampleRole).toBe('manager_sample')

    resetEmployeeDemoStore()
    expect(getEmployeeById(created!.id)).toBeUndefined()
  })

  it('does not expose financial data in synthetic employee or profile records', () => {
    const serialized = JSON.stringify({
      employees: MOCK_EMPLOYEES,
      tasks: MOCK_EMPLOYEE_TASKS,
      leaves: MOCK_EMPLOYEE_LEAVE_HISTORY,
    }).toLowerCase()

    for (const forbiddenTerm of ['salary', 'payroll', 'compensation', 'wage', 'bank']) {
      expect(serialized).not.toContain(forbiddenTerm)
    }
  })

  it('wires /employees/:employeeId route and directory <-> profile navigation without altering StatusBadge', () => {
    expect(routerSource).toContain("path: 'employees/:employeeId'")
    expect(routerSource).toContain('element: <EmployeeProfilePage />')
    expect(employeeDirectoryPageSource).toContain('navigate(`/employees/${employee.id}`)')
    expect(employeeProfilePageSource).toContain("navigate('/employees')")
    expect(statusBadgeSource).not.toContain('Approved')
  })
})
