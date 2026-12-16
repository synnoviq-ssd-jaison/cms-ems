import { describe, expect, it } from 'vitest'
import routerSource from '@/app/router.tsx?raw'
import statusBadgeSource from '@/components/shared/StatusBadge.tsx?raw'
import employeeDirectoryPageSource from '@/modules/users/pages/EmployeeDirectoryPage.tsx?raw'
import employeeProfilePageSource from '@/modules/users/pages/EmployeeProfilePage.tsx?raw'
import type { EmployeeRecord } from '@/modules/users/types/users.types'
import {
  canViewEmployeeLeaveDetails,
  formatKolkataBusinessDate,
  formatLeaveStatusLabel,
  getAvailabilityBadge,
  getLeaveStatusBadgeVariant,
  getTaskPriorityBadgeVariant,
  getTaskStatusBadgeVariant,
} from '@/modules/users/utils/employee-profile'

const targetEmployee: EmployeeRecord = {
  id: 'emp-101',
  email: 'maya.lin@example.test',
  full_name: 'Maya Lin',
  role: 'employee',
  department: 'Client Operations',
  daily_capacity_hrs: 8,
  is_active: true,
}

describe('employee profile backend integration', () => {
  it('enforces leave detail visibility by role, department scope, and self-ownership', () => {
    expect(
      canViewEmployeeLeaveDetails(
        {
          id: 'dir-1',
          role: 'director',
          email: 'director@example.test',
          department: 'Operations',
        },
        targetEmployee,
      ),
    ).toBe(true)

    expect(
      canViewEmployeeLeaveDetails(
        {
          id: 'sys-1',
          role: 'system_manager',
          email: 'sys@example.test',
          department: 'Operations',
        },
        targetEmployee,
      ),
    ).toBe(true)

    expect(
      canViewEmployeeLeaveDetails(
        {
          id: 'lead-1',
          role: 'dept_lead',
          email: 'lead@example.test',
          department: 'Client Operations',
        },
        targetEmployee,
      ),
    ).toBe(true)

    expect(
      canViewEmployeeLeaveDetails(
        {
          id: 'lead-2',
          role: 'dept_lead',
          email: 'eng.lead@example.test',
          department: 'Engineering',
        },
        targetEmployee,
      ),
    ).toBe(false)

    expect(
      canViewEmployeeLeaveDetails(
        {
          id: 'emp-101',
          role: 'employee',
          email: 'MAYA.LIN@example.test',
          department: 'Client Operations',
        },
        targetEmployee,
      ),
    ).toBe(true)

    expect(
      canViewEmployeeLeaveDetails(
        {
          id: 'emp-202',
          role: 'employee',
          email: 'colleague@example.test',
          department: 'Client Operations',
        },
        targetEmployee,
      ),
    ).toBe(false)

    expect(canViewEmployeeLeaveDetails(null, targetEmployee)).toBe(false)
  })

  it('maps availability, task, and leave statuses to module-specific variants', () => {
    expect(getAvailabilityBadge('available')).toEqual({
      label: 'Available',
      variant: 'success',
    })
    expect(getAvailabilityBadge('on_leave')).toEqual({
      label: 'On Leave',
      variant: 'info',
    })
    expect(getAvailabilityBadge('at_capacity')).toEqual({
      label: 'At Capacity',
      variant: 'warning',
    })
    expect(getAvailabilityBadge('inactive')).toEqual({
      label: 'Inactive',
      variant: 'muted',
    })

    expect(getLeaveStatusBadgeVariant('pending')).toBe('warning')
    expect(getLeaveStatusBadgeVariant('approved')).toBe('success')
    expect(getLeaveStatusBadgeVariant('rejected')).toBe('destructive')
    expect(formatLeaveStatusLabel('approved')).toBe('Approved')

    expect(getTaskPriorityBadgeVariant('high')).toBe('destructive')
    expect(getTaskPriorityBadgeVariant('medium')).toBe('warning')
    expect(getTaskPriorityBadgeVariant('low')).toBe('muted')

    expect(getTaskStatusBadgeVariant('done')).toBe('success')
    expect(getTaskStatusBadgeVariant('blocked')).toBe('destructive')
    expect(getTaskStatusBadgeVariant('in_progress')).toBe('info')
  })

  it('formats timestamps in Asia/Kolkata business dates', () => {
    expect(formatKolkataBusinessDate('2026-12-14T20:30:00Z')).toBe('2026-12-15')
    expect(formatKolkataBusinessDate(undefined)).toBe('—')
  })

  it('integrates real directory, capacity, tasks, and leave hooks without financial data or mock stores', () => {
    expect(employeeProfilePageSource).toContain('useDirectoryEmployee')
    expect(employeeProfilePageSource).toContain('useEmployeeCapacity')
    expect(employeeProfilePageSource).toContain('useTasks')
    expect(employeeProfilePageSource).toContain('useLeaves')
    expect(employeeProfilePageSource).toContain('useMyLeaves')
    expect(employeeProfilePageSource).toContain('LoadingState')
    expect(employeeProfilePageSource).toContain('EmptyState')

    const lowerSource = employeeProfilePageSource.toLowerCase()
    for (const forbidden of [
      'employee_finance_meta',
      'salary',
      'payroll',
      'bank',
      'employees.store',
      'employee-profile.mock',
    ]) {
      expect(lowerSource).not.toContain(forbidden)
    }
  })

  it('preserves route wiring and keeps StatusBadge.tsx unmodified', () => {
    expect(routerSource).toContain("path: 'employees/:employeeId'")
    expect(routerSource).toContain('element: <EmployeeProfilePage />')
    expect(employeeDirectoryPageSource).toContain('navigate(`/employees/${employeeId}`)')
    expect(employeeProfilePageSource).toContain("navigate('/employees')")
    expect(employeeProfilePageSource.match(/useDirectoryEmployees\(/g)?.length).toBe(1)
    expect(statusBadgeSource).not.toContain('approved')
    expect(statusBadgeSource).not.toContain('Approved')
  })
})
