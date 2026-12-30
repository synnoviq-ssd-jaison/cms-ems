import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { formatId, ID_PREFIXES } from '@/utils/formatId'
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarDays,
  ClipboardList,
  Clock,
  Gauge,
  History,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  User,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { PageHeader } from '@/components/shared/PageHeader'
import { SummaryCard } from '@/components/shared/SummaryCard'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { StatusFilter, type FilterOption } from '@/components/shared/StatusFilter'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { formatShortCode } from '@/lib/business-codes'
import {
  AttendanceProfileTab,
  canViewEmployeeAttendance,
  formatGenderCategoryLabel,
  getLunchBreakSlotForGender,
} from '@/modules/attendance'
import { useAuth } from '@/modules/auth'
import { useLeaves, useMyLeaves, type LeaveRecord } from '@/modules/leaves'
import { calculateLeaveDays } from '@/modules/leaves/utils/leave-helpers'
import { useTasks } from '@/modules/tasks/hooks/useTasks'
import type { TaskRecord } from '@/modules/tasks/services/tasks.service'
import {
  useDirectoryEmployee,
  useDirectoryEmployees,
  useEmployeeCapacity,
} from '@/modules/users/hooks/useEmployeeDirectory'
import type { EmployeeRecord } from '@/modules/users/types/users.types'
import {
  formatCapacityDuration,
  formatDailyCapacityLabel,
  formatUserRoleLabel,
  formatWeeklyCapacityLabel,
  getCapacityWindow,
  resolveEffectiveDailyCapacityHours,
  type CapacityWindowPreset,
} from '@/modules/users/utils/employee-directory'
import {
  canViewEmployeeLeaveDetails,
  formatKolkataBusinessDate,
  formatLeaveStatusLabel,
  formatTaskLabel,
  getAvailabilityBadge,
  getLeaveStatusBadgeVariant,
  getTaskPriorityBadgeVariant,
  getTaskStatusBadgeVariant,
} from '@/modules/users/utils/employee-profile'

const CAPACITY_PRESET_OPTIONS: readonly FilterOption<CapacityWindowPreset>[] = [
  { label: 'Today', value: 'today' },
  { label: 'Current Week', value: 'week' },
  { label: 'Current Month', value: 'month' },
]

function LeaveTableContent({
  employee,
  leaves,
  isLoading,
  isError,
  error,
  reviewersById,
}: {
  employee: EmployeeRecord
  leaves: readonly LeaveRecord[]
  isLoading: boolean
  isError: boolean
  error: unknown
  reviewersById: ReadonlyMap<string, string>
}) {
  const leaveColumns: readonly DataTableColumn<LeaveRecord>[] = [
    {
      key: 'leave_type',
      header: 'Leave Type',
      cell: (record) => (
        <span className="font-medium capitalize text-foreground">
          {record.leave_type}
        </span>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      cell: (record) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {record.start_date === record.end_date
            ? record.start_date
            : `${record.start_date} to ${record.end_date}`}
        </span>
      ),
    },
    {
      key: 'days',
      header: 'Days',
      cell: (record) => {
        const days = calculateLeaveDays(record.start_date, record.end_date)
        return (
          <span className="text-xs font-medium text-foreground tabular-nums">
            {days} {days === 1 ? 'day' : 'days'}
          </span>
        )
      },
    },
    {
      key: 'status',
      header: 'Status',
      cell: (record) => (
        <Badge variant={getLeaveStatusBadgeVariant(record.status)}>
          {formatLeaveStatusLabel(record.status)}
        </Badge>
      ),
    },
    {
      key: 'approved_by',
      header: 'Reviewer',
      cell: (record) => (
        <span className="text-xs text-muted-foreground">
          {record.approved_by
            ? (reviewersById.get(record.approved_by) ?? record.approved_by)
            : record.status === 'pending'
              ? 'Pending review'
              : '—'}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Submitted',
      cell: (record) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatKolkataBusinessDate(record.created_at)}
        </span>
      ),
    },
  ]

  if (isLoading) {
    return <LoadingState label="Loading leave records..." rows={3} />
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
      >
        {error instanceof Error
          ? error.message
          : 'Unable to load leave history.'}
      </div>
    )
  }

  return (
    <DataTable
      data={leaves}
      columns={leaveColumns}
      getRowKey={(record) => record.id}
      caption={`Leave history for ${employee.full_name}`}
      emptyState={
        <EmptyState
          icon={<CalendarDays className="size-5" />}
          title="No leave history"
          description="No leave requests have been recorded for this employee."
        />
      }
    />
  )
}

function SelfLeaveSection({
  employee,
  reviewersById,
}: {
  employee: EmployeeRecord
  reviewersById: ReadonlyMap<string, string>
}) {
  const query = useMyLeaves(employee.id)
  return (
    <LeaveTableContent
      employee={employee}
      leaves={query.data ?? []}
      isLoading={query.isLoading}
      isError={query.isError}
      error={query.error}
      reviewersById={reviewersById}
    />
  )
}

function AuthorizedTeamLeaveSection({
  employee,
  reviewersById,
}: {
  employee: EmployeeRecord
  reviewersById: ReadonlyMap<string, string>
}) {
  const query = useLeaves({ userId: employee.id })
  return (
    <LeaveTableContent
      employee={employee}
      leaves={query.data ?? []}
      isLoading={query.isLoading}
      isError={query.isError}
      error={query.error}
      reviewersById={reviewersById}
    />
  )
}

function EmployeeProfileContent({ employee }: { employee: EmployeeRecord }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const [capacityPreset, setCapacityPreset] =
    useState<CapacityWindowPreset>('week')

  const canViewAttendance = useMemo(
    () => canViewEmployeeAttendance(user, employee),
    [user, employee],
  )
  const activeTab: 'overview' | 'attendance' =
    canViewAttendance && searchParams.get('tab') === 'attendance' ? 'attendance' : 'overview'
  const handleTabChange = (tab: 'overview' | 'attendance') => {
    const next = new URLSearchParams(searchParams)
    if (tab === 'attendance') {
      next.set('tab', 'attendance')
    } else {
      next.delete('tab')
    }
    setSearchParams(next, { replace: true })
  }

  const lunchSlot = getLunchBreakSlotForGender(employee.gender_category)

  const capacityWindow = useMemo(
    () => getCapacityWindow(capacityPreset),
    [capacityPreset],
  )

  const capacityState = useEmployeeCapacity({
    employeeId: employee.id,
    workingDays: capacityWindow.workingDays,
    rangeStart: capacityWindow.rangeStart,
    rangeEnd: capacityWindow.rangeEnd,
  })

  const tasksQuery = useTasks({ assigneeId: employee.id })
  const allDirectoryQuery = useDirectoryEmployees({})

  const canViewLeave = useMemo(
    () => canViewEmployeeLeaveDetails(user, employee),
    [user, employee],
  )

  const reviewersById = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of allDirectoryQuery.data ?? []) {
      map.set(item.id, item.full_name)
    }
    return map
  }, [allDirectoryQuery.data])

  const departmentWorkloadStats = useMemo(() => {
    const members = (allDirectoryQuery.data ?? []).filter(
      (item) => item.department === employee.department && item.is_active,
    )
    const totalDailyCapacity = members.reduce(
      (sum, item) => sum + resolveEffectiveDailyCapacityHours(Number(item.daily_capacity_hrs || 0)),
      0,
    )
    return {
      activeCount: members.length,
      totalDailyCapacity,
    }
  }, [allDirectoryQuery.data, employee.department])

  const tasks = tasksQuery.data ?? []
  const capacity = capacityState.capacity
  const availabilityBadge = capacity
    ? getAvailabilityBadge(capacity.availabilityStatus)
    : null

  const taskColumns: readonly DataTableColumn<TaskRecord>[] = [
    {
      key: 'title',
      header: 'Task',
      cell: (task) => (
        <div className="min-w-48">
          <p className="font-medium text-foreground">{task.title}</p>
          <p className="font-mono text-xs text-muted-foreground" title={task.id}>
            {formatId(task.id, ID_PREFIXES.TASK)}
          </p>
        </div>
      ),
    },
    {
      key: 'est_hours',
      header: 'Est. Hours',
      cell: (task) => (
        <span className="text-xs font-medium text-foreground tabular-nums">
          {task.est_hours}h
        </span>
      ),
    },
    {
      key: 'due_date',
      header: 'Due Date',
      cell: (task) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {task.due_date}
        </span>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      cell: (task) => (
        <Badge
          variant={getTaskPriorityBadgeVariant(task.priority)}
          className="capitalize"
        >
          {formatTaskLabel(task.priority)}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (task) => (
        <Badge
          variant={getTaskStatusBadgeVariant(task.status)}
          className="capitalize"
        >
          {formatTaskLabel(task.status)}
        </Badge>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={employee.full_name}
        description={`${employee.department || 'Unassigned'} · ${formatUserRoleLabel(employee.role)}`}
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge label={employee.is_active ? 'Active' : 'Inactive'} />
            {availabilityBadge ? (
              <Badge variant={availabilityBadge.variant}>
                {availabilityBadge.label}
              </Badge>
            ) : null}
          </div>
        }
        actions={
          <>
            {user?.role !== 'employee' ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/employees')}
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span>Back to Employee Directory</span>
              </Button>
            ) : null}
            {user?.role === 'director' ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/director/users')}
              >
                <Shield aria-hidden="true" className="size-4" />
                <span>Manage in User Management</span>
              </Button>
            ) : null}
          </>
        }
      />

      <div
        role="tablist"
        aria-label="Employee profile sections"
        className="flex items-center gap-1 border-b border-border"
      >
        <button
          id="employee-profile-tab-overview"
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          aria-controls="employee-profile-panel-overview"
          onClick={() => handleTabChange('overview')}
          className={
            activeTab === 'overview'
              ? 'border-b-2 border-primary px-3 py-2 text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
              : 'border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
          }
        >
          Overview
        </button>
        {canViewAttendance ? (
          <button
            id="employee-profile-tab-attendance"
            type="button"
            role="tab"
            aria-selected={activeTab === 'attendance'}
            aria-controls="employee-profile-panel-attendance"
            onClick={() => handleTabChange('attendance')}
            className={
              activeTab === 'attendance'
                ? 'border-b-2 border-primary px-3 py-2 text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
                : 'border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
            }
          >
            Attendance
          </button>
        ) : null}
      </div>

      {activeTab === 'attendance' && canViewAttendance ? (
        <div
          id="employee-profile-panel-attendance"
          role="tabpanel"
          aria-labelledby="employee-profile-tab-attendance"
        >
          <AttendanceProfileTab employee={employee} />
        </div>
      ) : (
        <div
          id="employee-profile-panel-overview"
          role="tabpanel"
          aria-labelledby="employee-profile-tab-overview"
          className="space-y-6"
        >
      <section aria-label="Employee profile overview metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Daily Working Capacity"
            value={formatDailyCapacityLabel(employee.daily_capacity_hrs)}
            subtitle={`${formatWeeklyCapacityLabel(employee.daily_capacity_hrs)}${
              capacity
                ? ` · ${formatCapacityDuration(capacity.normalCapacityHours)} in window`
                : ' (Mon–Sat)'
            }`}
            tone="info"
            icon={<Gauge className="size-5" />}
          />
          <SummaryCard
            title="Available Capacity"
            value={
              capacityState.isLoading
                ? '...'
                : capacity
                  ? `${capacity.remainingCapacityHours} hrs`
                  : '—'
            }
            subtitle={
              !canViewLeave
                ? `${capacity?.assignedWorkloadHours ?? 0}h assigned`
                : capacity
                  ? `${capacity.assignedWorkloadHours}h assigned · ${capacity.approvedLeaveDays} leave days`
                  : 'Capacity status'
            }
            tone={
              availabilityBadge?.variant === 'success'
                ? 'success'
                : availabilityBadge?.variant === 'warning'
                  ? 'warning'
                  : 'default'
            }
            icon={<Clock className="size-5" />}
          />
          <SummaryCard
            title="Assigned Tasks"
            value={tasksQuery.isLoading ? '...' : tasks.length}
            subtitle={
              capacity
                ? `${capacity.assignedWorkloadHours}h open workload`
                : 'Active assigned tasks'
            }
            icon={<ClipboardList className="size-5" />}
          />
          <SummaryCard
            title="Approved Leave Days"
            value={
              !canViewLeave
                ? 'Restricted'
                : capacityState.isLoading
                  ? '...'
                  : capacity
                    ? `${capacity.approvedLeaveDays} days`
                    : '0 days'
            }
            subtitle={
              canViewLeave
                ? `${capacityWindow.rangeStart} to ${capacityWindow.rangeEnd}`
                : 'Visible to employee & authorized leads'
            }
            tone={canViewLeave ? 'success' : 'default'}
            icon={<CalendarDays className="size-5" />}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User aria-hidden="true" className="size-4 text-muted-foreground" />
              <span>Basic Information</span>
            </CardTitle>
            <CardDescription>
              Employee identity, department, role, and account status
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Employee Name</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {employee.full_name}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Employee ID</dt>
                <dd className="mt-1 truncate font-mono font-medium text-foreground">
                  {formatShortCode('EMP', employee.id, (employee as typeof employee & { short_code?: string | null }).short_code)}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3 sm:col-span-2">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Mail aria-hidden="true" className="size-3.5" />
                  <span>Email</span>
                </dt>
                <dd className="mt-1 truncate font-medium text-foreground">
                  {employee.email}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Department</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {employee.department || 'Unassigned'}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Role</dt>
                <dd className="mt-1">
                  <Badge variant="outline">
                    {formatUserRoleLabel(employee.role)}
                  </Badge>
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Account Status</dt>
                <dd className="mt-1.5">
                  <StatusBadge
                    label={employee.is_active ? 'Active' : 'Inactive'}
                  />
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Profile Created</dt>
                <dd className="mt-1 font-medium text-foreground tabular-nums">
                  {formatKolkataBusinessDate(employee.created_at)}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Gender Category</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {formatGenderCategoryLabel(employee.gender_category)}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Lunch Break Slot</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {lunchSlot ? lunchSlot.label : 'Not configured'}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Briefcase
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
                <span>Working &amp; Capacity Information</span>
              </CardTitle>
              <CardDescription>
                {capacityWindow.rangeStart} to {capacityWindow.rangeEnd} (
                {capacityWindow.workingDays}d window)
              </CardDescription>
            </div>
            <StatusFilter
              id="profile-capacity-window"
              label="Window"
              value={capacityPreset}
              options={CAPACITY_PRESET_OPTIONS}
              onChange={setCapacityPreset}
            />
          </CardHeader>
          <CardContent className="space-y-4">
            {capacityState.isLoading ? (
              <LoadingState label="Calculating employee capacity..." rows={3} />
            ) : capacityState.isError || !capacity ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                Unable to load live capacity calculations for this employee.
              </div>
            ) : (
              <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-border p-3">
                  <dt className="text-muted-foreground">Availability</dt>
                  <dd className="mt-1.5">
                    {availabilityBadge ? (
                      <Badge variant={availabilityBadge.variant}>
                        {availabilityBadge.label}
                      </Badge>
                    ) : null}
                  </dd>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <dt className="text-muted-foreground">
                    Leave-Adjusted Capacity
                  </dt>
                  <dd className="mt-1 font-semibold text-foreground tabular-nums">
                    {canViewLeave
                      ? `${capacity.leaveAdjustedCapacityHours} hrs (${capacity.approvedLeaveDays} leave days)`
                      : 'Restricted'}
                  </dd>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <dt className="text-muted-foreground">Assigned Workload</dt>
                  <dd className="mt-1 font-semibold text-foreground tabular-nums">
                    {capacity.assignedWorkloadHours} hrs
                  </dd>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <dt className="text-muted-foreground">Available Capacity</dt>
                  <dd className="mt-1 font-semibold text-foreground tabular-nums">
                    {capacity.remainingCapacityHours} hrs
                  </dd>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <dt className="text-muted-foreground">
                    Recorded Working Hours
                  </dt>
                  <dd className="mt-1 font-medium text-foreground tabular-nums">
                    {canViewLeave ? `${capacity.recordedWorkingHours} hrs` : 'Restricted'}
                  </dd>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Building2 aria-hidden="true" className="size-3.5" />
                    <span>Department Capacity</span>
                  </dt>
                  <dd className="mt-1 font-medium whitespace-nowrap text-foreground tabular-nums">
                    {allDirectoryQuery.isLoading
                      ? '...'
                      : `${departmentWorkloadStats.activeCount} active · ${formatCapacityDuration(departmentWorkloadStats.totalDailyCapacity)}/day`}
                  </dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <ClipboardList
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              <span>Assigned Tasks</span>
            </CardTitle>
            <CardDescription>
              Authorized tasks currently assigned to {employee.full_name}
            </CardDescription>
          </div>
          <Badge variant="outline">{tasks.length} tasks</Badge>
        </CardHeader>
        <CardContent>
          {tasksQuery.isLoading ? (
            <LoadingState label="Loading assigned tasks..." rows={3} />
          ) : tasksQuery.isError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
            >
              {tasksQuery.error instanceof Error
                ? tasksQuery.error.message
                : 'Unable to load assigned tasks.'}
            </div>
          ) : (
            <DataTable
              data={tasks}
              columns={taskColumns}
              getRowKey={(task) => task.id}
              caption={`Assigned tasks for ${employee.full_name}`}
              emptyState={
                <EmptyState
                  icon={<ClipboardList className="size-5" />}
                  title="No assigned tasks"
                  description="No authorized tasks are currently assigned to this employee."
                />
              }
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              <span>Leave Information</span>
            </CardTitle>
            <CardDescription>
              Approved leave records and leave history
            </CardDescription>
          </div>
          {canViewLeave ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate(`/employees/${employee.id}/leaves`)}
            >
              <History aria-hidden="true" className="size-3.5" />
              <span>View Leave History</span>
            </Button>
          ) : (
            <Badge variant="muted">Restricted View</Badge>
          )}
        </CardHeader>
        <CardContent>
          {!canViewLeave ? (
            <EmptyState
              icon={<Lock className="size-5" />}
              title="Leave details restricted"
              description="Approved leave details and leave history are visible only to the employee and authorized department leads, system managers, or directors."
            />
          ) : user?.id === employee.id ? (
            <SelfLeaveSection
              employee={employee}
              reviewersById={reviewersById}
            />
          ) : (
            <AuthorizedTeamLeaveSection
              employee={employee}
              reviewersById={reviewersById}
            />
          )}
        </CardContent>
      </Card>
        </div>
      )}
    </div>
  )
}

export function EmployeeProfilePage() {
  const { employeeId } = useParams<{ employeeId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const employeeQuery = useDirectoryEmployee(employeeId)
  const employee = employeeQuery.data

  if (employeeQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Employee Profile"
          description="Loading employee details and workspace capacity..."
          actions={
            user?.role !== 'employee' ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/employees')}
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span>Back to Employee Directory</span>
              </Button>
            ) : undefined
          }
        />
        <LoadingState label="Loading employee profile..." rows={5} />
      </div>
    )
  }

  if (employeeQuery.isError || !employee) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Employee Profile"
          description="Unable to load the requested employee record."
          actions={
            user?.role !== 'employee' ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/employees')}
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span>Back to Employee Directory</span>
              </Button>
            ) : undefined
          }
        />
        <div
          role="alert"
          className="flex flex-col items-start gap-4 rounded-xl border border-destructive/30 bg-destructive/10 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-destructive"
            />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-destructive">
                Employee profile unavailable
              </h2>
              <p className="text-xs text-muted-foreground">
                {employeeQuery.error instanceof Error
                  ? employeeQuery.error.message
                  : `No employee record found for ID ${employeeId ?? 'unknown'}.`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void employeeQuery.refetch()}
            >
              <RefreshCw aria-hidden="true" className="size-3.5" />
              <span>Retry</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => navigate('/employees')}
            >
              Return to Directory
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return <EmployeeProfileContent key={employee.id} employee={employee} />
}
