import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderKanban,
  Gauge,
  History,
  Lock,
  Mail,
  MapPin,
  Pencil,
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
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { useAuth } from '@/modules/auth'
import { getSampleRoleLabel } from '@/modules/users/services/employees.mock'
import {
  assignEmployeeSampleRole,
  saveEmployeeProfile,
  useEmployeeStore,
} from '@/modules/users/services/employees.store'
import {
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
import { UserProfileFormDialog } from '@/modules/users/components/UserProfileFormDialog'
import { AssignRoleDialog } from '@/modules/users/components/AssignRoleDialog'
import type {
  EmployeeAssignedTask,
  EmployeeLeaveRecord,
  SampleEmployeeRole,
  UserProfileFormInput,
} from '@/modules/users/types/employee.types'

export function EmployeeProfilePage() {
  const { employeeId } = useParams<{ employeeId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { employees } = useEmployeeStore()

  const [isLoading, setIsLoading] = useState(true)
  const [profileDialogOpen, setProfileDialogOpen] = useState(false)
  const [roleDialogOpen, setRoleDialogOpen] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  useEffect(() => {
    setIsLoading(true)
    const timer = window.setTimeout(() => {
      setIsLoading(false)
    }, 100)
    return () => window.clearTimeout(timer)
  }, [employeeId])

  const employee = useMemo(
    () => employees.find((item) => item.id === employeeId),
    [employees, employeeId],
  )

  const tasks = useMemo(
    () => (employee ? getTasksForEmployee(employee.id) : []),
    [employee],
  )

  const leaveHistory = useMemo(
    () => (employee ? getLeaveHistoryForEmployee(employee.id) : []),
    [employee],
  )

  const leaveSummary = useMemo(
    () => (employee ? getLeaveSummaryForEmployee(employee.id) : null),
    [employee],
  )

  const canViewLeave = useMemo(
    () => (employee ? canViewEmployeeLeaveDetails(user, employee) : false),
    [user, employee],
  )

  const goBackToDirectory = () => {
    navigate('/employees')
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Employee Profile"
          description="Loading employee details and workspace allocations..."
          actions={
            <Button type="button" variant="outline" onClick={goBackToDirectory}>
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Back to Employee Directory</span>
            </Button>
          }
        />
        <LoadingState label="Loading employee profile..." rows={5} />
      </div>
    )
  }

  if (!employee) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Employee Profile"
          description="Unable to locate the requested employee record."
          actions={
            <Button type="button" variant="outline" onClick={goBackToDirectory}>
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Back to Employee Directory</span>
            </Button>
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
                Employee record not found
              </h2>
              <p className="text-xs text-muted-foreground">
                No employee matches ID{' '}
                <code className="font-mono">{employeeId ?? 'unknown'}</code> in the
                current synthetic directory.
              </p>
            </div>
          </div>
          <Button type="button" size="sm" onClick={goBackToDirectory}>
            Return to Directory
          </Button>
        </div>
      </div>
    )
  }

  const capacityInfo = formatDailyWorkingCapacity(employee.capacity)

  const handleSaveProfile = (
    values: UserProfileFormInput,
    editingEmployeeId?: string,
  ) => {
    const updated = saveEmployeeProfile(values, editingEmployeeId)
    if (updated) {
      setFeedbackMessage(
        `Updated "${updated.fullName}" in local demo state. Changes reset on browser refresh.`,
      )
    }
  }

  const handleAssignRole = (targetId: string, newRole: SampleEmployeeRole) => {
    const updated = assignEmployeeSampleRole(targetId, newRole)
    if (updated) {
      setFeedbackMessage(
        `Updated sample role to "${getSampleRoleLabel(newRole)}" for ${updated.fullName} in local demo state.`,
      )
    }
  }

  const taskColumns: readonly DataTableColumn<EmployeeAssignedTask>[] = [
    {
      key: 'id',
      header: 'Task ID',
      cell: (task) => (
        <span className="font-mono text-xs text-muted-foreground">{task.id}</span>
      ),
    },
    {
      key: 'title',
      header: 'Task & Project',
      cell: (task) => (
        <div className="min-w-48">
          <p className="font-medium text-foreground">{task.title}</p>
          <p className="text-xs text-muted-foreground">{task.projectName}</p>
        </div>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      cell: (task) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {task.dueDate}
        </span>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      cell: (task) => (
        <Badge variant={getTaskPriorityBadgeVariant(task.priority)}>
          {task.priority}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (task) => (
        <Badge variant={getTaskStatusBadgeVariant(task.status)}>
          {task.status}
        </Badge>
      ),
    },
  ]

  const leaveColumns: readonly DataTableColumn<EmployeeLeaveRecord>[] = [
    {
      key: 'id',
      header: 'Request ID',
      cell: (record) => (
        <span className="font-mono text-xs text-muted-foreground">
          {record.id}
        </span>
      ),
    },
    {
      key: 'leaveType',
      header: 'Leave Type',
      cell: (record) => (
        <span className="font-medium text-foreground">{record.leaveType}</span>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      cell: (record) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {record.startDate === record.endDate
            ? record.startDate
            : `${record.startDate} to ${record.endDate}`}
        </span>
      ),
    },
    {
      key: 'days',
      header: 'Days',
      cell: (record) => (
        <span className="text-xs font-medium text-foreground tabular-nums">
          {record.days} {record.days === 1 ? 'day' : 'days'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (record) => (
        <Badge variant={getLeaveStatusBadgeVariant(record.status)}>
          {record.status}
        </Badge>
      ),
    },
    {
      key: 'details',
      header: 'Reason & Reviewer',
      cell: (record) => (
        <div className="min-w-40">
          <p className="text-xs text-foreground">{record.reason}</p>
          <p className="text-[11px] text-muted-foreground">
            {record.reviewedBy ? `Reviewed by ${record.reviewedBy}` : 'Pending review'}
          </p>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={employee.fullName}
        description={`${employee.jobTitle} · ${employee.department} · ${employee.id}`}
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge label={employee.activeStatus} />
            <StatusBadge label={employee.availability} />
            <Badge variant="warning">Local Demo Profile</Badge>
          </div>
        }
        actions={
          <>
            <Button type="button" variant="outline" onClick={goBackToDirectory}>
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Back to Employee Directory</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setProfileDialogOpen(true)}
            >
              <Pencil aria-hidden="true" className="size-4" />
              <span>Edit Profile</span>
            </Button>
            <Button type="button" onClick={() => setRoleDialogOpen(true)}>
              <Shield aria-hidden="true" className="size-4" />
              <span>Assign Sample Role</span>
            </Button>
          </>
        }
      />

      <div
        role="note"
        className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground"
      >
        <span className="font-medium text-foreground">Frontend Demo Mode:</span>{' '}
        Employee profile, task allocations, and leave details use synthetic data in
        local state only. No financial or live database records are accessed.
      </div>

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

      {/* Top KPI summary */}
      <section aria-label="Employee profile overview metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Daily Working Capacity"
            value={`${capacityInfo.hoursPerDay} hrs/day`}
            subtitle={`${employee.capacity}% of standard 8h capacity`}
            tone="info"
            icon={<Gauge className="size-5" />}
          />
          <SummaryCard
            title="Availability"
            value={employee.availability}
            subtitle={`Account status: ${employee.activeStatus}`}
            tone={
              employee.availability === 'Available'
                ? 'success'
                : employee.availability === 'Busy'
                  ? 'warning'
                  : 'default'
            }
            icon={<Clock className="size-5" />}
          />
          <SummaryCard
            title="Assigned Tasks"
            value={tasks.length}
            subtitle={`${employee.assignedProjectsCount} active projects`}
            icon={<ClipboardList className="size-5" />}
          />
          <SummaryCard
            title="Leave Balance"
            value={
              canViewLeave && leaveSummary
                ? `${leaveSummary.remainingDays} days`
                : 'Restricted'
            }
            subtitle={
              canViewLeave && leaveSummary
                ? `${leaveSummary.approvedDaysUsed} of ${leaveSummary.annualAllowanceDays} annual days approved`
                : 'Visible to employee & authorized leads'
            }
            tone={canViewLeave ? 'success' : 'default'}
            icon={<CalendarDays className="size-5" />}
          />
        </div>
      </section>

      {/* Basic & Working Information */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User aria-hidden="true" className="size-4 text-muted-foreground" />
              <span>Basic Information</span>
            </CardTitle>
            <CardDescription>
              Core employee identity, department, and role metadata
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Employee Name</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {employee.fullName}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Employee ID</dt>
                <dd className="mt-1 font-mono font-medium text-foreground">
                  {employee.id}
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
                  {employee.department}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Job Title / Role</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {employee.jobTitle}
                </dd>
                <dd className="mt-1">
                  <Badge variant="outline">
                    {getSampleRoleLabel(employee.sampleRole)}
                  </Badge>
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Account Status</dt>
                <dd className="mt-1.5">
                  <StatusBadge label={employee.activeStatus} />
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin aria-hidden="true" className="size-3.5" />
                  <span>Location</span>
                </dt>
                <dd className="mt-1 font-medium text-foreground">
                  {employee.location}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              <span>Working Information</span>
            </CardTitle>
            <CardDescription>
              Daily working capacity, availability, and project allocation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-muted-foreground">
                  Daily Working Capacity
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {capacityInfo.label}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, employee.capacity))}%`,
                  }}
                />
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Employee Availability</dt>
                <dd className="mt-1.5">
                  <StatusBadge label={employee.availability} />
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <FolderKanban aria-hidden="true" className="size-3.5" />
                  <span>Assigned Projects</span>
                </dt>
                <dd className="mt-1 font-medium text-foreground tabular-nums">
                  {employee.assignedProjectsCount}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Reporting Manager</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {employee.manager}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Joined Date</dt>
                <dd className="mt-1 font-medium text-foreground tabular-nums">
                  {employee.joinedDate}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      {/* Assigned Tasks */}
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
              Synthetic sample task assignments associated with {employee.fullName}
            </CardDescription>
          </div>
          <Badge variant="outline">{tasks.length} tasks</Badge>
        </CardHeader>
        <CardContent>
          <DataTable
            data={tasks}
            columns={taskColumns}
            getRowKey={(task) => task.id}
            caption={`Assigned tasks for ${employee.fullName}`}
            emptyState={
              <EmptyState
                icon={<ClipboardList className="size-5" />}
                title="No assigned tasks"
                description="This employee currently has no active sample tasks assigned."
              />
            }
          />
        </CardContent>
      </Card>

      {/* Leave Information */}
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
              Approved leave summary and synthetic leave request history
            </CardDescription>
          </div>
          {canViewLeave ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{leaveHistory.length} records</Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate(`/employees/${employee.id}/leaves`)}
              >
                <History aria-hidden="true" className="size-3.5" />
                <span>View Leave History</span>
              </Button>
            </div>
          ) : (
            <Badge variant="muted">Restricted View</Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!canViewLeave ? (
            <EmptyState
              icon={<Lock className="size-5" />}
              title="Leave details restricted"
              description="Approved leave details and leave history are visible only to the employee and authorized department leads, system managers, or directors."
            />
          ) : (
            <>
              {leaveSummary ? (
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-border bg-muted/20 p-3">
                    <p className="text-muted-foreground">Annual Allowance</p>
                    <p className="mt-1 font-semibold text-foreground tabular-nums">
                      {leaveSummary.annualAllowanceDays} days
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3">
                    <p className="text-muted-foreground">Approved Days Used</p>
                    <p className="mt-1 font-semibold text-foreground tabular-nums">
                      {leaveSummary.approvedDaysUsed} days
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3">
                    <p className="text-muted-foreground">Pending Requests</p>
                    <p className="mt-1 font-semibold text-foreground tabular-nums">
                      {leaveSummary.pendingRequestsCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3">
                    <p className="text-muted-foreground">Latest Approved Leave</p>
                    <p className="mt-1 font-medium text-foreground">
                      {leaveSummary.currentApprovedWindow ?? 'None recorded'}
                    </p>
                  </div>
                </div>
              ) : null}

              <DataTable
                data={leaveHistory}
                columns={leaveColumns}
                getRowKey={(record) => record.id}
                caption={`Leave history for ${employee.fullName}`}
                emptyState={
                  <EmptyState
                    icon={<CalendarDays className="size-5" />}
                    title="No leave history"
                    description="No synthetic leave requests have been recorded for this employee."
                  />
                }
              />
            </>
          )}
        </CardContent>
      </Card>

      <UserProfileFormDialog
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
        editingEmployee={employee}
        onSaveProfile={handleSaveProfile}
      />

      <AssignRoleDialog
        open={roleDialogOpen}
        onOpenChange={setRoleDialogOpen}
        employee={employee}
        onAssignRole={handleAssignRole}
      />
    </div>
  )
}
