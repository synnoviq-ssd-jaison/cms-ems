import type { FilterOption } from '@/components/shared/StatusFilter'
import { getSampleRoleLabel } from '@/modules/users/services/employees.mock'
import type {
  Employee,
  EmployeeActiveStatus,
  EmployeeAvailability,
} from '@/modules/users/types/employee.types'

export type ActiveStatusFilter = 'All' | EmployeeActiveStatus
export type AvailabilityFilter = 'All' | EmployeeAvailability

export interface EmployeeDirectoryFilters {
  searchQuery: string
  department: string
  activeStatus: ActiveStatusFilter
  availability: AvailabilityFilter
}

export interface EmployeeDirectorySummary {
  total: number
  active: number
  inactive: number
  onLeave: number
  averageCapacity: number
}

export function buildDepartmentOptions(
  baseDepartments: readonly string[],
  employees: readonly Employee[],
): readonly FilterOption<string>[] {
  const unique = Array.from(
    new Set([
      ...baseDepartments,
      ...employees.map((employee) => employee.department).filter(Boolean),
    ]),
  ).sort()

  return [
    { label: 'All departments', value: 'All' },
    ...unique.map((department) => ({ label: department, value: department })),
  ]
}

export function filterEmployees(
  employees: readonly Employee[],
  filters: EmployeeDirectoryFilters,
): Employee[] {
  const query = filters.searchQuery.trim().toLowerCase()

  return employees.filter((employee) => {
    if (
      filters.department !== 'All' &&
      employee.department !== filters.department
    ) {
      return false
    }

    if (
      filters.activeStatus !== 'All' &&
      employee.activeStatus !== filters.activeStatus
    ) {
      return false
    }

    if (
      filters.availability !== 'All' &&
      employee.availability !== filters.availability
    ) {
      return false
    }

    if (!query) {
      return true
    }

    return (
      employee.id.toLowerCase().includes(query) ||
      employee.fullName.toLowerCase().includes(query) ||
      employee.jobTitle.toLowerCase().includes(query) ||
      employee.department.toLowerCase().includes(query) ||
      employee.email.toLowerCase().includes(query) ||
      employee.location.toLowerCase().includes(query) ||
      getSampleRoleLabel(employee.sampleRole).toLowerCase().includes(query)
    )
  })
}

export function computeEmployeeDirectorySummary(
  employees: readonly Employee[],
): EmployeeDirectorySummary {
  const activeEmployees = employees.filter(
    (employee) => employee.activeStatus === 'Active',
  )
  const inactive = employees.length - activeEmployees.length
  const onLeave = employees.filter(
    (employee) => employee.availability === 'On Leave',
  ).length

  const averageCapacity =
    activeEmployees.length > 0
      ? Math.round(
          activeEmployees.reduce((sum, item) => sum + item.capacity, 0) /
            activeEmployees.length,
        )
      : 0

  return {
    total: employees.length,
    active: activeEmployees.length,
    inactive,
    onLeave,
    averageCapacity,
  }
}
