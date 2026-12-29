import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Briefcase,
  ExternalLink,
  Gauge,
  History,
  Mail,
  RefreshCw,
  Shield,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/shared/PageHeader'
import { SummaryCard } from '@/components/shared/SummaryCard'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusFilter, type FilterOption } from '@/components/shared/StatusFilter'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { useLayoutContext } from '@/components/layout/layout-context'
import { formatShortCode } from '@/lib/business-codes'
import { useAuth } from '@/modules/auth'
import {
  useDirectoryEmployees,
  useEmployeeCapacity,
} from '@/modules/users/hooks/useEmployeeDirectory'
import {
  buildDirectoryDepartmentOptions,
  computeEmployeeDirectorySummary,
  filterDirectoryEmployees,
  formatDailyCapacityLabel,
  formatUserRoleLabel,
  formatWeeklyCapacityLabel,
  getCapacityWindow,
  type DirectoryRoleFilter,
  type DirectoryStatusFilter,
} from '@/modules/users/utils/employee-directory'
import {
  canViewEmployeeLeaveDetails,
  getAvailabilityBadge,
} from '@/modules/users/utils/employee-profile'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

const ROLE_FILTER_OPTIONS: readonly FilterOption<DirectoryRoleFilter>[] = [
  { label: 'All roles', value: 'all' },
  { label: 'Director', value: 'director' },
  { label: 'System Manager', value: 'system_manager' },
  { label: 'Department Lead', value: 'dept_lead' },
  { label: 'Employee', value: 'employee' },
]

const STATUS_FILTER_OPTIONS: readonly FilterOption<DirectoryStatusFilter>[] = [
  { label: 'All statuses', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Inactive', value: 'inactive' },
]

function EmployeeDrawerContent({
  employee,
  canViewLeaves,
  onViewFullProfile,
  onViewLeaveHistory,
}: {
  employee: EmployeeRecord
  canViewLeaves: boolean
  onViewFullProfile: (employeeId: string) => void
  onViewLeaveHistory: (employeeId: string) => void
}) {
  const windowParams = useMemo(() => getCapacityWindow('week'), [])
  const {
    capacity,
    isLoading: isCapacityLoading,
    isError: isCapacityError,
  } = useEmployeeCapacity({
    employeeId: employee.id,
    workingDays: windowParams.workingDays,
    rangeStart: windowParams.rangeStart,
    rangeEnd: windowParams.rangeEnd,
  })

  const availabilityBadge = capacity
    ? getAvailabilityBadge(capacity.availabilityStatus)
    : null

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={employee.is_active ? 'Active' : 'Inactive'} />
          {availabilityBadge ? (
            <Badge variant={availabilityBadge.variant}>
              {availabilityBadge.label}
            </Badge>
          ) : null}
        </div>
        <Badge variant="outline">{formatUserRoleLabel(employee.role)}</Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => onViewFullProfile(employee.id)}
        >
          <ExternalLink aria-hidden="true" className="size-3.5" />
          <span>View Full Profile</span>
        </Button>
        {canViewLeaves ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onViewLeaveHistory(employee.id)}
          >
            <History aria-hidden="true" className="size-3.5" />
            <span>Leave History</span>
          </Button>
        ) : null}
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center gap-2 text-foreground">
          <Briefcase
            aria-hidden="true"
            className="size-3.5 text-muted-foreground"
          />
          <span className="font-medium">
            {employee.department || 'Unassigned'} · {formatUserRoleLabel(employee.role)}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Mail aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{employee.email}</span>
        </div>
      </div>

      <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-foreground">
            Capacity Overview ({windowParams.rangeStart} to {windowParams.rangeEnd})
          </span>
        </div>
        {isCapacityLoading ? (
          <p className="text-muted-foreground">Calculating capacity...</p>
        ) : isCapacityError || !capacity ? (
          <p className="text-muted-foreground">
            Daily capacity:{' '}
            <span className="whitespace-nowrap">
              {formatDailyCapacityLabel(employee.daily_capacity_hrs)}
            </span>{' '}
            <span className="whitespace-nowrap">
              ({formatWeeklyCapacityLabel(employee.daily_capacity_hrs)})
            </span>
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-md border border-border p-2.5">
              <p className="text-muted-foreground">Daily Capacity</p>
              <p className="mt-1 font-medium whitespace-nowrap text-foreground tabular-nums">
                {formatDailyCapacityLabel(capacity.dailyCapacityHrs)}
              </p>
              <p className="text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                {formatWeeklyCapacityLabel(capacity.dailyCapacityHrs)}
              </p>
            </div>
            <div className="rounded-md border border-border p-2.5">
              <p className="text-muted-foreground">Available Capacity</p>
              <p className="mt-1 font-medium text-foreground tabular-nums">
                {capacity.remainingCapacityHours} hrs
              </p>
            </div>
            <div className="rounded-md border border-border p-2.5">
              <p className="text-muted-foreground">Assigned Workload</p>
              <p className="mt-1 font-medium text-foreground tabular-nums">
                {capacity.assignedWorkloadHours} hrs
              </p>
            </div>
            <div className="rounded-md border border-border p-2.5">
              <p className="text-muted-foreground">Approved Leave Days</p>
              <p className="mt-1 font-medium text-foreground tabular-nums">
                {canViewLeaves ? capacity.approvedLeaveDays : 'Restricted'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function EmployeeDirectoryPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openDrawer, closeDrawer } = useLayoutContext()

  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<string>('all')
  const [roleFilter, setRoleFilter] = useState<DirectoryRoleFilter>('all')
  const [statusFilter, setStatusFilter] = useState<DirectoryStatusFilter>('all')
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    null,
  )

  const allEmployeesQuery = useDirectoryEmployees({})

  const allEmployees = useMemo(
    () => allEmployeesQuery.data ?? [],
    [allEmployeesQuery.data],
  )
  const employees = useMemo(
    () =>
      filterDirectoryEmployees(allEmployees, {
        search: searchQuery,
        department: departmentFilter,
        role: roleFilter,
        status: statusFilter,
      }),
    [allEmployees, searchQuery, departmentFilter, roleFilter, statusFilter],
  )

  const departmentOptions = useMemo<readonly FilterOption<string>[]>(
    () => buildDirectoryDepartmentOptions(allEmployees),
    [allEmployees],
  )

  const summaryStats = useMemo(
    () => computeEmployeeDirectorySummary(allEmployees),
    [allEmployees],
  )

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    departmentFilter !== 'all' ||
    roleFilter !== 'all' ||
    statusFilter !== 'all'

  const resetFilters = () => {
    setSearchQuery('')
    setDepartmentFilter('all')
    setRoleFilter('all')
    setStatusFilter('all')
  }

  const openFullProfile = useCallback(
    (employeeId: string) => {
      closeDrawer()
      navigate(`/employees/${employeeId}`)
    },
    [closeDrawer, navigate],
  )

  const openLeaveHistory = useCallback(
    (employeeId: string) => {
      closeDrawer()
      navigate(`/employees/${employeeId}/leaves`)
    },
    [closeDrawer, navigate],
  )

  const inspectEmployee = useCallback(
    (employee: EmployeeRecord) => {
      setSelectedEmployeeId(employee.id)
      const canViewLeaves = canViewEmployeeLeaveDetails(user, employee)
      openDrawer({
        title: employee.full_name,
        subtitle: `${employee.department || 'Unassigned'} · ${formatUserRoleLabel(employee.role)}`,
        content: (
          <EmployeeDrawerContent
            employee={employee}
            canViewLeaves={canViewLeaves}
            onViewFullProfile={openFullProfile}
            onViewLeaveHistory={openLeaveHistory}
          />
        ),
      })
    },
    [user, openDrawer, openFullProfile, openLeaveHistory],
  )

  const columns: readonly DataTableColumn<EmployeeRecord>[] = [
    {
      key: 'name',
      header: 'Employee',
      cell: (employee) => (
        <div className="min-w-44">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">
              {formatShortCode('EMP', employee.id, (employee as EmployeeRecord & { short_code?: string | null }).short_code)}
            </span>
            <p className="font-medium text-foreground">{employee.full_name}</p>
          </div>
          <p className="text-xs text-muted-foreground">{employee.email}</p>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      cell: (employee) => (
        <span className="text-foreground">
          {employee.department || 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      cell: (employee) => (
        <Badge variant="outline">{formatUserRoleLabel(employee.role)}</Badge>
      ),
    },
    {
      key: 'capacity',
      header: 'Daily Capacity',
      cell: (employee) => (
        <span className="text-xs font-medium whitespace-nowrap text-foreground tabular-nums">
          {formatDailyCapacityLabel(employee.daily_capacity_hrs)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (employee) => (
        <StatusBadge label={employee.is_active ? 'Active' : 'Inactive'} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (employee) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              openFullProfile(employee.id)
            }}
            aria-label={`View profile for ${employee.full_name}`}
          >
            <ExternalLink aria-hidden="true" className="size-3.5" />
            <span>Profile</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              inspectEmployee(employee)
            }}
          >
            Inspect
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Directory"
        description="Browse active employees, departments, roles, and daily working capacity."
        actions={
          user?.role === 'director' ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/director/users')}
            >
              <Shield aria-hidden="true" className="size-4" />
              <span>User Management</span>
            </Button>
          ) : undefined
        }
      />

      <section aria-label="Employee directory summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Employees"
            value={allEmployeesQuery.isLoading ? '...' : summaryStats.total}
            subtitle="Authorized directory records"
            icon={<Users className="size-5" />}
          />
          <SummaryCard
            title="Active"
            value={allEmployeesQuery.isLoading ? '...' : summaryStats.active}
            subtitle="Currently active accounts"
            tone="success"
            icon={<UserCheck className="size-5" />}
          />
          <SummaryCard
            title="Inactive"
            value={allEmployeesQuery.isLoading ? '...' : summaryStats.inactive}
            subtitle="Deactivated accounts"
            tone="warning"
            icon={<UserMinus className="size-5" />}
          />
          <SummaryCard
            title="Avg Daily Capacity"
            value={
              allEmployeesQuery.isLoading
                ? '...'
                : formatDailyCapacityLabel(summaryStats.averageDailyCapacityHrs)
            }
            subtitle={
              allEmployeesQuery.isLoading
                ? 'Across active employees'
                : `${formatWeeklyCapacityLabel(summaryStats.averageDailyCapacityHrs)} (Mon–Sat)`
            }
            tone="info"
            icon={<Gauge className="size-5" />}
          />
        </div>
      </section>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search by employee name or email..."
            ariaLabel="Search employees"
            className="lg:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <StatusFilter
              id="employee-department-filter"
              label="Department"
              value={departmentFilter}
              options={departmentOptions}
              onChange={setDepartmentFilter}
            />
            <StatusFilter
              id="employee-role-filter"
              label="Role"
              value={roleFilter}
              options={ROLE_FILTER_OPTIONS}
              onChange={setRoleFilter}
            />
            <StatusFilter
              id="employee-status-filter"
              label="Status"
              value={statusFilter}
              options={STATUS_FILTER_OPTIONS}
              onChange={setStatusFilter}
            />
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
              >
                Reset
              </Button>
            ) : null}
            <span className="text-xs text-muted-foreground tabular-nums">
              {employees.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {allEmployeesQuery.isLoading ? (
        <LoadingState label="Loading employee directory..." rows={5} />
      ) : allEmployeesQuery.isError ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {allEmployeesQuery.error instanceof Error
                ? allEmployeesQuery.error.message
                : 'Unable to load employee directory.'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void allEmployeesQuery.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      ) : (
        <DataTable
          data={employees}
          columns={columns}
          getRowKey={(employee) => employee.id}
          selectedKey={selectedEmployeeId}
          onRowClick={inspectEmployee}
          caption="Employee directory"
          emptyState={
            <EmptyState
              icon={<Users className="size-5" />}
              title={
                hasActiveFilters
                  ? 'No matching employees'
                  : 'No employees found'
              }
              description={
                hasActiveFilters
                  ? 'No employees match your current search, department, role, or status filters.'
                  : 'No employee records were returned for your account.'
              }
              action={
                hasActiveFilters ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </Button>
                ) : undefined
              }
            />
          }
        />
      )}
    </div>
  )
}
