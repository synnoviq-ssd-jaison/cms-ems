import { Search } from 'lucide-react'
import type { EmployeeFilters } from '@/modules/users/types/users.types'

interface EmployeeFiltersBarProps {
  filters: EmployeeFilters
  departments: string[]
  onChange: (next: EmployeeFilters) => void
}

export function EmployeeFiltersBar({ filters, departments, onChange }: EmployeeFiltersBarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={filters.search ?? ''}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          placeholder="Search by name or email..."
          className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <select
        value={filters.department ?? 'all'}
        onChange={(e) => onChange({ ...filters, department: e.target.value })}
        className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
      >
        <option value="all">All Departments</option>
        {departments.map((dept) => (
          <option key={dept} value={dept}>
            {dept}
          </option>
        ))}
      </select>

      <select
        value={filters.status ?? 'all'}
        onChange={(e) =>
          onChange({ ...filters, status: e.target.value as EmployeeFilters['status'] })
        }
        className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
      >
        <option value="all">All Statuses</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>
    </div>
  )
}
