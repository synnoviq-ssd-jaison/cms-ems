import { describe, expect, it } from 'vitest'
import routerSource from '@/app/router.tsx?raw'
import sidebarSource from '@/components/layout/Sidebar.tsx?raw'
import { MOCK_EMPLOYEES, EMPLOYEE_DEPARTMENTS } from '@/modules/users/services/employees.mock'
import {
  buildDepartmentOptions,
  computeEmployeeDirectorySummary,
  filterEmployees,
} from '@/modules/users/utils/employee-directory'

describe('employee directory', () => {
  it('filters employees by search query across name, email, department, location, and role', () => {
    const byName = filterEmployees(MOCK_EMPLOYEES, {
      searchQuery: 'maya',
      department: 'All',
      activeStatus: 'All',
      availability: 'All',
    })
    expect(byName).toHaveLength(1)
    expect(byName[0]?.id).toBe('EMP-101')

    const byLocation = filterEmployees(MOCK_EMPLOYEES, {
      searchQuery: 'seattle',
      department: 'All',
      activeStatus: 'All',
      availability: 'All',
    })
    expect(byLocation).toHaveLength(1)
    expect(byLocation[0]?.fullName).toBe('Noah Alvarez')
  })

  it('filters employees by department, active status, and availability', () => {
    const engineeringActive = filterEmployees(MOCK_EMPLOYEES, {
      searchQuery: '',
      department: 'Engineering',
      activeStatus: 'Active',
      availability: 'Available',
    })
    expect(engineeringActive.map((e) => e.id)).toEqual(['EMP-103', 'EMP-105'])

    const onLeave = filterEmployees(MOCK_EMPLOYEES, {
      searchQuery: '',
      department: 'All',
      activeStatus: 'All',
      availability: 'On Leave',
    })
    expect(onLeave).toHaveLength(1)
    expect(onLeave[0]?.id).toBe('EMP-104')
  })

  it('computes directory summary metrics accurately', () => {
    const summary = computeEmployeeDirectorySummary(MOCK_EMPLOYEES)
    expect(summary).toEqual({
      total: 6,
      active: 5,
      inactive: 1,
      onLeave: 1,
      averageCapacity: 83,
    })
  })

  it('builds sorted department options with All first', () => {
    const options = buildDepartmentOptions(EMPLOYEE_DEPARTMENTS, MOCK_EMPLOYEES)
    expect(options[0]).toEqual({ label: 'All departments', value: 'All' })
    expect(options.slice(1).map((o) => o.value)).toEqual([
      'Client Operations',
      'Design',
      'Engineering',
      'Human Resources',
      'Operations',
    ])
  })

  it('routes /employees to EmployeeDirectoryPage and keeps /director/users on UsersPage', () => {
    expect(routerSource).toContain("path: 'employees'")
    expect(routerSource).toContain('element: <EmployeeDirectoryPage />')
    expect(routerSource).toContain("path: 'director/users'")
    expect(routerSource).toContain('element: <UsersPage />')
    expect(sidebarSource).toContain("to: '/employees'")
  })
})
