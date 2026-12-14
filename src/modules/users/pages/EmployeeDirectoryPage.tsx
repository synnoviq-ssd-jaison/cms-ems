import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Gauge,
  Mail,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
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
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { useLayoutContext } from '@/components/layout/layout-context'
import {
  EMPLOYEE_DEPARTMENTS,
  getSampleRoleLabel,
} from '@/modules/users/services/employees.mock'
import {
  assignEmployeeSampleRole,
  resetEmployeeDemoStore,
  saveEmployeeProfile,
  useEmployeeStore,
} from '@/modules/users/services/employees.store'
import { UserProfileFormDialog } from '@/modules/users/components/UserProfileFormDialog'
import { AssignRoleDialog } from '@/modules/users/components/AssignRoleDialog'
import type {
  Employee,
  SampleEmployeeRole,
  UserProfileFormInput,
} from '@/modules/users/types/employee.types'
import {
  buildDepartmentOptions,
  computeEmployeeDirectorySummary,
  filterEmployees,
  type ActiveStatusFilter,
  type AvailabilityFilter,
} from '@/modules/users/utils/employee-directory'

const ACTIVE_STATUS_OPTIONS: readonly FilterOption<ActiveStatusFilter>[] = [
  { label: 'All statuses', value: 'All' },
  { label: 'Active', value: 'Active' },
  { label: 'Inactive', value: 'Inactive' },
]

const AVAILABILITY_OPTIONS: readonly FilterOption<AvailabilityFilter>[] = [
  { label: 'All availability', value: 'All' },
  { label: 'Available', value: 'Available' },
  { label: 'Busy', value: 'Busy' },
  { label: 'On Leave', value: 'On Leave' },
]

function EmployeeDetailsContent({
  employee,
  onEdit,
  onAssignRole,
  onViewFullProfile,
}: {
  employee: Employee
  onEdit: (target: Employee) => void
  onAssignRole: (target: Employee) => void
  onViewFullProfile: (target: Employee) => void
}) {
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={employee.activeStatus} />
          <StatusBadge label={employee.availability} />
        </div>
        <Badge variant="outline">{getSampleRoleLabel(employee.sampleRole)}</Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => onViewFullProfile(employee)}
        >
          <ExternalLink aria-hidden="true" className="size-3.5" />
          <span>View Full Profile</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onEdit(employee)}
        >
          <Pencil aria-hidden="true" className="size-3.5" />
          <span>Edit Profile</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onAssignRole(employee)}
        >
          <Shield aria-hidden="true" className="size-3.5" />
          <span>Assign Sample Role</span>
        </Button>
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center gap-2 text-foreground">
          <Briefcase aria-hidden="true" className="size-3.5 text-muted-foreground" />
          <span className="font-medium">
            {employee.jobTitle} · {employee.department}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Mail aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{employee.email}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
          <span>{employee.location}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Capacity</p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {employee.capacity}%
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Sample Role</p>
          <p className="mt-1 font-medium text-foreground">
            {getSampleRoleLabel(employee.sampleRole)}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Manager</p>
          <p className="mt-1 font-medium text-foreground">{employee.manager}</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Assigned Projects</p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {employee.assignedProjectsCount}
          </p>
        </div>
      </div>

      <p className="rounded-lg border border-dashed border-border p-3 text-[11px] leading-relaxed text-muted-foreground">
        Local demo profile only. Edits and sample role assignments reset when the
        page refreshes.
      </p>
    </div>
  )
}

export function EmployeeDirectoryPage() {
  const navigate = useNavigate()
  const { openDrawer, closeDrawer } = useLayoutContext()

  const { employees, hasDemoChanges } = useEmployeeStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<string>('All')
  const [activeFilter, setActiveFilter] = useState<ActiveStatusFilter>('All')
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>('All')
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    null,
  )

  const [profileDialogOpen, setProfileDialogOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)

  const [roleDialogOpen, setRoleDialogOpen] = useState(false)
  const [roleTargetEmployee, setRoleTargetEmployee] = useState<Employee | null>(
    null,
  )

  const [resetDemoConfirmOpen, setResetDemoConfirmOpen] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  const openCreateDialog = useCallback(() => {
    setEditingEmployee(null)
    setProfileDialogOpen(true)
  }, [])

  const openEditDialog = useCallback((employee: Employee) => {
    setEditingEmployee(employee)
    setProfileDialogOpen(true)
  }, [])

  const openRoleDialog = useCallback((employee: Employee) => {
    setRoleTargetEmployee(employee)
    setRoleDialogOpen(true)
  }, [])

  const openFullProfile = useCallback(
    (employee: Employee) => {
      closeDrawer()
      navigate(`/employees/${employee.id}`)
    },
    [closeDrawer, navigate],
  )

  const inspectEmployee = useCallback(
    (employee: Employee) => {
      setSelectedEmployeeId(employee.id)
      openDrawer({
        title: employee.fullName,
        subtitle: `${employee.id} · Local Demo Profile`,
        content: (
          <EmployeeDetailsContent
            employee={employee}
            onEdit={openEditDialog}
            onAssignRole={openRoleDialog}
            onViewFullProfile={openFullProfile}
          />
        ),
      })
    },
    [openDrawer, openEditDialog, openRoleDialog, openFullProfile],
  )

  const handleSaveProfile = (
    values: UserProfileFormInput,
    editingEmployeeId?: string,
  ) => {
    const saved = saveEmployeeProfile(values, editingEmployeeId)
    if (!saved) return

    if (editingEmployeeId) {
      setFeedbackMessage(
        `Updated "${saved.fullName}" in local demo state. Changes are temporary and reset on refresh.`,
      )
      inspectEmployee(saved)
      return
    }

    setFeedbackMessage(
      `Created "${saved.fullName}" in local demo state. No database record was saved.`,
    )
    inspectEmployee(saved)
  }

  const handleAssignRole = (
    employeeId: string,
    newRole: SampleEmployeeRole,
  ) => {
    const updated = assignEmployeeSampleRole(employeeId, newRole)
    if (updated) {
      setFeedbackMessage(
        `Assigned placeholder role "${getSampleRoleLabel(newRole)}" to ${updated.fullName} in local demo state only.`,
      )
      inspectEmployee(updated)
    }
  }

  const departmentOptions = useMemo<readonly FilterOption<string>[]>(
    () => buildDepartmentOptions(EMPLOYEE_DEPARTMENTS, employees),
    [employees],
  )

  const filteredEmployees = useMemo(
    () =>
      filterEmployees(employees, {
        searchQuery,
        department: departmentFilter,
        activeStatus: activeFilter,
        availability: availabilityFilter,
      }),
    [employees, searchQuery, departmentFilter, activeFilter, availabilityFilter],
  )

  const summaryStats = useMemo(
    () => computeEmployeeDirectorySummary(employees),
    [employees],
  )

  const resetFilters = () => {
    setSearchQuery('')
    setDepartmentFilter('All')
    setActiveFilter('All')
    setAvailabilityFilter('All')
  }

  const handleResetDemoData = () => {
    resetEmployeeDemoStore()
    setSelectedEmployeeId(null)
    setFeedbackMessage('Restored initial synthetic employee directory records.')
  }

  const columns: readonly DataTableColumn<Employee>[] = [
    {
      key: 'name',
      header: 'Profile',
      cell: (employee) => (
        <div className="min-w-44">
          <p className="font-medium text-foreground">{employee.fullName}</p>
          <p className="text-xs text-muted-foreground">{employee.email}</p>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      cell: (employee) => (
        <div className="min-w-36">
          <p className="text-foreground">{employee.department}</p>
          <p className="text-xs text-muted-foreground">{employee.jobTitle}</p>
        </div>
      ),
    },
    {
      key: 'capacity',
      header: 'Capacity',
      cell: (employee) => (
        <div className="flex min-w-24 items-center gap-2">
          <div
            aria-hidden="true"
            className="h-1.5 w-14 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${Math.min(100, Math.max(0, employee.capacity))}%` }}
            />
          </div>
          <span className="text-xs font-medium text-foreground tabular-nums">
            {employee.capacity}%
          </span>
        </div>
      ),
    },
    {
      key: 'sampleRole',
      header: 'Sample Role',
      cell: (employee) => (
        <Badge variant="outline">{getSampleRoleLabel(employee.sampleRole)}</Badge>
      ),
    },
    {
      key: 'availability',
      header: 'Availability',
      cell: (employee) => <StatusBadge label={employee.availability} />,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (employee) => <StatusBadge label={employee.activeStatus} />,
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
              openEditDialog(employee)
            }}
            aria-label={`Edit ${employee.fullName}`}
          >
            <Pencil aria-hidden="true" className="size-3.5" />
            <span>Edit</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              openRoleDialog(employee)
            }}
            aria-label={`Assign sample role for ${employee.fullName}`}
          >
            <Shield aria-hidden="true" className="size-3.5" />
            <span>Role</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              openFullProfile(employee)
            }}
            aria-label={`View profile for ${employee.fullName}`}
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
        description="Manage employee profiles, capacity, active status, and sample role placeholders."
        badge={<Badge variant="warning">Local Demo State</Badge>}
        actions={
          <>
            {hasDemoChanges ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetDemoConfirmOpen(true)}
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>Reset Demo Data</span>
              </Button>
            ) : null}
            <Button type="button" onClick={openCreateDialog}>
              <Plus aria-hidden="true" className="size-4" />
              <span>Create User Profile</span>
            </Button>
          </>
        }
      />

      {feedbackMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="font-medium underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Summary metrics */}
      <section aria-label="Employee directory summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Profiles"
            value={summaryStats.total}
            subtitle="Synthetic directory records"
            icon={<Users className="size-5" />}
          />
          <SummaryCard
            title="Active"
            value={summaryStats.active}
            subtitle="Currently active in demo list"
            tone="success"
            icon={<UserCheck className="size-5" />}
          />
          <SummaryCard
            title="Inactive"
            value={summaryStats.inactive}
            subtitle="Marked inactive in directory"
            tone="warning"
            icon={<UserMinus className="size-5" />}
          />
          <SummaryCard
            title="Avg Active Capacity"
            value={`${summaryStats.averageCapacity}%`}
            subtitle="Across active sample profiles"
            tone="info"
            icon={<Gauge className="size-5" />}
          />
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search by name, department, role, or email..."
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
              id="employee-status-filter"
              label="Status"
              value={activeFilter}
              options={ACTIVE_STATUS_OPTIONS}
              onChange={setActiveFilter}
            />
            <StatusFilter
              id="employee-availability-filter"
              label="Availability"
              value={availabilityFilter}
              options={AVAILABILITY_OPTIONS}
              onChange={setAvailabilityFilter}
            />
            <span className="text-xs text-muted-foreground tabular-nums">
              {filteredEmployees.length} of {employees.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Directory Table */}
      <DataTable
        data={filteredEmployees}
        columns={columns}
        getRowKey={(employee) => employee.id}
        selectedKey={selectedEmployeeId}
        onRowClick={inspectEmployee}
        caption="Employee directory using synthetic sample data and local state"
        emptyState={
          <EmptyState
            icon={<Users className="size-5" />}
            title="No matching employees"
            description="No synthetic employee entries match your current search or filters."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                >
                  Reset filters
                </Button>
                <Button type="button" size="sm" onClick={openCreateDialog}>
                  Create User Profile
                </Button>
              </div>
            }
          />
        }
      />

      <UserProfileFormDialog
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
        editingEmployee={editingEmployee}
        onSaveProfile={handleSaveProfile}
      />

      <AssignRoleDialog
        open={roleDialogOpen}
        onOpenChange={setRoleDialogOpen}
        employee={roleTargetEmployee}
        onAssignRole={handleAssignRole}
      />

      <ConfirmDialog
        open={resetDemoConfirmOpen}
        onOpenChange={setResetDemoConfirmOpen}
        title="Restore initial synthetic data?"
        description="This discards all local profile additions, edits, and sample role updates in this view."
        confirmLabel="Restore demo data"
        cancelLabel="Cancel"
        destructive
        onConfirm={handleResetDemoData}
      />
    </div>
  )
}
