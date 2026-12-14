import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Ban,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarX2,
  CheckCircle2,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/shared/PageHeader'
import { SummaryCard } from '@/components/shared/SummaryCard'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusFilter, type FilterOption } from '@/components/shared/StatusFilter'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { useLayoutContext } from '@/components/layout/layout-context'
import { useAuth } from '@/modules/auth'
import {
  LEAVE_STATUS_OPTIONS,
  LEAVE_TYPE_OPTIONS,
} from '@/modules/leaves/services/leaves.mock'
import {
  approveLeaveRequest,
  cancelLeaveRequest,
  createLeaveRequest,
  rejectLeaveRequest,
  resetLeavesDemoStore,
  useLeaveStore,
} from '@/modules/leaves/services/leaves.store'
import {
  canCancelLeaveRequest,
  canReviewLeaveRequest,
  canSubmitLeaveForEmployee,
  computeLeaveSummary,
  filterLeaveRequests,
  getLeaveStatusBadgeVariant,
} from '@/modules/leaves/utils/leave-helpers'
import { ApplyLeaveDialog } from '@/modules/leaves/components/ApplyLeaveDialog'
import {
  LeaveDecisionDialog,
  type LeaveDecisionMode,
} from '@/modules/leaves/components/LeaveDecisionDialog'
import { LeaveDetailsDrawerContent } from '@/modules/leaves/components/LeaveDetailsDrawerContent'
import type {
  CreateLeaveRequestInput,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
} from '@/modules/leaves/types/leave.types'
import { EMPLOYEE_DEPARTMENTS } from '@/modules/users/services/employees.mock'
import { buildDepartmentOptions } from '@/modules/users/utils/employee-directory'
import type { Employee } from '@/modules/users/types/employee.types'

type LeaveTypeFilter = 'All' | LeaveType
type LeaveStatusFilter = 'All' | LeaveStatus

const LEAVE_TYPE_FILTER_OPTIONS: readonly FilterOption<LeaveTypeFilter>[] = [
  { label: 'All types', value: 'All' },
  ...LEAVE_TYPE_OPTIONS.map((type) => ({ label: type, value: type })),
]

const LEAVE_STATUS_FILTER_OPTIONS: readonly FilterOption<LeaveStatusFilter>[] = [
  { label: 'All statuses', value: 'All' },
  ...LEAVE_STATUS_OPTIONS.map((status) => ({ label: status, value: status })),
]

export function LeavesPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openDrawer, closeDrawer } = useLayoutContext()
  const { requests, hasDemoChanges, employees } = useLeaveStore()

  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<string>('All')
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<LeaveTypeFilter>('All')
  const [statusFilter, setStatusFilter] = useState<LeaveStatusFilter>('All')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    null,
  )

  const [applyDialogOpen, setApplyDialogOpen] = useState(false)
  const [decisionDialogState, setDecisionDialogState] = useState<{
    open: boolean
    mode: LeaveDecisionMode
    request: LeaveRequest | null
  }>({ open: false, mode: 'approve', request: null })

  const [cancelTarget, setCancelTarget] = useState<LeaveRequest | null>(null)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsLoading(false)
    }, 100)
    return () => window.clearTimeout(timer)
  }, [])

  const employeesById = useMemo(() => {
    const map = new Map<string, Employee>()
    for (const employee of employees) {
      map.set(employee.id, employee)
    }
    return map
  }, [employees])

  const eligibleSubmitEmployees = useMemo(
    () =>
      employees.filter((employee) =>
        canSubmitLeaveForEmployee(user, employee, employees),
      ),
    [employees, user],
  )

  const matchedSelfEmployeeId = useMemo(() => {
    if (!user) return undefined
    const email = user.email.trim().toLowerCase()
    return employees.find((item) => item.email.trim().toLowerCase() === email)?.id
  }, [employees, user])

  const departmentOptions = useMemo<readonly FilterOption<string>[]>(
    () => buildDepartmentOptions(EMPLOYEE_DEPARTMENTS, employees),
    [employees],
  )

  const filteredRequests = useMemo(
    () =>
      filterLeaveRequests(requests, employeesById, {
        searchQuery,
        department: departmentFilter,
        leaveType: leaveTypeFilter,
        status: statusFilter,
        dateFrom,
        dateTo,
      }),
    [
      requests,
      employeesById,
      searchQuery,
      departmentFilter,
      leaveTypeFilter,
      statusFilter,
      dateFrom,
      dateTo,
    ],
  )

  const summary = useMemo(() => computeLeaveSummary(requests), [requests])

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    departmentFilter !== 'All' ||
    leaveTypeFilter !== 'All' ||
    statusFilter !== 'All' ||
    dateFrom.length > 0 ||
    dateTo.length > 0

  const resetFilters = () => {
    setSearchQuery('')
    setDepartmentFilter('All')
    setLeaveTypeFilter('All')
    setStatusFilter('All')
    setDateFrom('')
    setDateTo('')
  }

  const openDecisionDialog = useCallback(
    (request: LeaveRequest, mode: LeaveDecisionMode) => {
      setErrorMessage(null)
      setDecisionDialogState({ open: true, mode, request })
    },
    [],
  )

  const openCancelConfirm = useCallback((request: LeaveRequest) => {
    setErrorMessage(null)
    setCancelTarget(request)
  }, [])

  const openEmployeeProfile = useCallback(
    (employeeId: string) => {
      closeDrawer()
      navigate(`/employees/${employeeId}`)
    },
    [closeDrawer, navigate],
  )

  const openEmployeeLeaveHistory = useCallback(
    (employeeId: string) => {
      closeDrawer()
      navigate(`/employees/${employeeId}/leaves`)
    },
    [closeDrawer, navigate],
  )

  const inspectRequest = useCallback(
    (request: LeaveRequest) => {
      const employee = employeesById.get(request.employeeId)
      const canReview = canReviewLeaveRequest(user, request, employee)
      const canCancel = canCancelLeaveRequest(user, request, employee)
      setSelectedRequestId(request.id)
      openDrawer({
        title: `${request.leaveType} Leave · ${request.id}`,
        subtitle: `${employee?.fullName ?? request.employeeId} · ${request.status}`,
        content: (
          <LeaveDetailsDrawerContent
            request={request}
            employee={employee}
            canApproveOrReject={canReview}
            canCancel={canCancel}
            onApprove={(target) => openDecisionDialog(target, 'approve')}
            onReject={(target) => openDecisionDialog(target, 'reject')}
            onCancelRequest={openCancelConfirm}
            onViewEmployeeProfile={openEmployeeProfile}
            onViewEmployeeLeaveHistory={openEmployeeLeaveHistory}
          />
        ),
      })
    },
    [
      employeesById,
      user,
      openDrawer,
      openDecisionDialog,
      openCancelConfirm,
      openEmployeeProfile,
      openEmployeeLeaveHistory,
    ],
  )

  const handleSubmitLeave = (input: CreateLeaveRequestInput) => {
    setErrorMessage(null)
    const created = createLeaveRequest(input, user, employees)
    const employee = employeesById.get(created.employeeId)
    setFeedbackMessage(
      `Submitted leave request ${created.id} for ${employee?.fullName ?? created.employeeId} (${created.days} ${created.days === 1 ? 'day' : 'days'}).`,
    )
    inspectRequest(created)
  }

  const handleConfirmDecision = (
    requestId: string,
    mode: LeaveDecisionMode,
    decisionNote: string,
  ) => {
    setErrorMessage(null)
    const updated =
      mode === 'approve'
        ? approveLeaveRequest(requestId, user, decisionNote)
        : rejectLeaveRequest(requestId, user, decisionNote)

    const employee = employeesById.get(updated.employeeId)
    setFeedbackMessage(
      `${mode === 'approve' ? 'Approved' : 'Rejected'} leave request ${updated.id} for ${employee?.fullName ?? updated.employeeId}.`,
    )
    inspectRequest(updated)
  }

  const handleConfirmCancel = () => {
    if (!cancelTarget) return
    setErrorMessage(null)
    try {
      const employee = employeesById.get(cancelTarget.employeeId)
      const updated = cancelLeaveRequest(cancelTarget.id, user, employee)
      setFeedbackMessage(
        `Cancelled leave request ${updated.id} for ${employee?.fullName ?? updated.employeeId}.`,
      )
      inspectRequest(updated)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to cancel this leave request.',
      )
    } finally {
      setCancelTarget(null)
    }
  }

  const handleResetDemoData = () => {
    resetLeavesDemoStore()
    setSelectedRequestId(null)
    setErrorMessage(null)
    closeDrawer()
    setFeedbackMessage('Restored initial synthetic leave requests.')
  }

  const columns: readonly DataTableColumn<LeaveRequest>[] = [
    {
      key: 'employee',
      header: 'Employee',
      cell: (request) => {
        const employee = employeesById.get(request.employeeId)
        return (
          <div className="min-w-40">
            <p className="font-medium text-foreground">
              {employee?.fullName ?? 'Unknown Employee'}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {request.employeeId}
            </p>
          </div>
        )
      },
    },
    {
      key: 'department',
      header: 'Department',
      cell: (request) => (
        <span className="text-foreground">
          {employeesById.get(request.employeeId)?.department ?? 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'leaveType',
      header: 'Leave Type',
      cell: (request) => (
        <span className="font-medium text-foreground">{request.leaveType}</span>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      cell: (request) => (
        <div className="min-w-32 text-xs tabular-nums">
          <p className="text-foreground">{request.startDate}</p>
          <p className="text-muted-foreground">to {request.endDate}</p>
        </div>
      ),
    },
    {
      key: 'days',
      header: 'Days',
      cell: (request) => (
        <span className="text-xs font-medium text-foreground tabular-nums">
          {request.days} {request.days === 1 ? 'day' : 'days'}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      cell: (request) => (
        <p
          title={request.reason}
          className="max-w-48 truncate text-xs text-muted-foreground"
        >
          {request.reason}
        </p>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (request) => (
        <Badge variant={getLeaveStatusBadgeVariant(request.status)}>
          {request.status}
        </Badge>
      ),
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      cell: (request) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {request.submittedAt}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (request) => {
        const employee = employeesById.get(request.employeeId)
        const canReview = canReviewLeaveRequest(user, request, employee)
        const canCancel = canCancelLeaveRequest(user, request, employee)
        return (
          <div className="flex items-center justify-end gap-1">
            {canReview ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(event) => {
                    event.stopPropagation()
                    openDecisionDialog(request, 'approve')
                  }}
                  aria-label={`Approve ${request.id}`}
                >
                  <CheckCircle2
                    aria-hidden="true"
                    className="size-3.5 text-emerald-600 dark:text-emerald-400"
                  />
                  <span>Approve</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(event) => {
                    event.stopPropagation()
                    openDecisionDialog(request, 'reject')
                  }}
                  aria-label={`Reject ${request.id}`}
                >
                  <XCircle
                    aria-hidden="true"
                    className="size-3.5 text-destructive"
                  />
                  <span>Reject</span>
                </Button>
              </>
            ) : null}

            {canCancel ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(event) => {
                  event.stopPropagation()
                  openCancelConfirm(request)
                }}
                aria-label={`Cancel ${request.id}`}
              >
                <Ban aria-hidden="true" className="size-3.5" />
                <span>Cancel</span>
              </Button>
            ) : null}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(event) => {
                event.stopPropagation()
                inspectRequest(request)
              }}
            >
              View
            </Button>
          </div>
        )
      },
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        description="Submit, review, filter, and manage employee leave requests."
        badge={<Badge variant="warning">Local Demo State</Badge>}
        actions={
          <>
            {hasDemoChanges ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetConfirmOpen(true)}
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>Reset Demo Data</span>
              </Button>
            ) : null}
            <Button
              type="button"
              onClick={() => {
                setErrorMessage(null)
                setApplyDialogOpen(true)
              }}
            >
              <Plus aria-hidden="true" className="size-4" />
              <span>Submit Leave Request</span>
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

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="font-medium underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Dashboard Summary */}
      <section aria-label="Leave request summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Requests"
            value={summary.total}
            subtitle="All synthetic leave requests"
            icon={<CalendarDays className="size-5" />}
          />
          <SummaryCard
            title="Pending Requests"
            value={summary.pending}
            subtitle="Awaiting review or action"
            tone="warning"
            icon={<CalendarClock className="size-5" />}
          />
          <SummaryCard
            title="Approved Requests"
            value={summary.approved}
            subtitle="Approved leave requests"
            tone="success"
            icon={<CalendarCheck2 className="size-5" />}
          />
          <SummaryCard
            title="Rejected Requests"
            value={summary.rejected}
            subtitle="Declined leave requests"
            tone="default"
            icon={<CalendarX2 className="size-5" />}
          />
        </div>
      </section>

      {/* Search & Filters */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search by employee name, employee ID, or request ID..."
              ariaLabel="Search leave requests"
              className="lg:max-w-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              <StatusFilter
                id="leave-department-filter"
                label="Department"
                value={departmentFilter}
                options={departmentOptions}
                onChange={setDepartmentFilter}
              />
              <StatusFilter
                id="leave-type-filter"
                label="Type"
                value={leaveTypeFilter}
                options={LEAVE_TYPE_FILTER_OPTIONS}
                onChange={setLeaveTypeFilter}
              />
              <StatusFilter
                id="leave-status-filter"
                label="Status"
                value={statusFilter}
                options={LEAVE_STATUS_FILTER_OPTIONS}
                onChange={setStatusFilter}
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="leave-date-from"
                  className="text-xs font-medium whitespace-nowrap text-muted-foreground"
                >
                  From
                </label>
                <Input
                  id="leave-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                  className="h-9 w-40"
                />
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="leave-date-to"
                  className="text-xs font-medium whitespace-nowrap text-muted-foreground"
                >
                  To
                </label>
                <Input
                  id="leave-date-to"
                  type="date"
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                  className="h-9 w-40"
                />
              </div>
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                >
                  Reset filters
                </Button>
              ) : null}
            </div>

            <span className="text-xs text-muted-foreground tabular-nums">
              {filteredRequests.length} of {requests.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Leave Request List */}
      {isLoading ? (
        <LoadingState label="Loading leave requests..." rows={5} />
      ) : (
        <DataTable
          data={filteredRequests}
          columns={columns}
          getRowKey={(request) => request.id}
          selectedKey={selectedRequestId}
          onRowClick={inspectRequest}
          caption="Leave requests using synthetic sample data and local state"
          emptyState={
            <EmptyState
              icon={<CalendarDays className="size-5" />}
              title={
                requests.length === 0
                  ? 'No leave requests submitted'
                  : 'No matching leave requests'
              }
              description={
                requests.length === 0
                  ? 'Submit a leave request to start tracking approvals in local state.'
                  : 'No leave requests match your current search, status, type, or date filters.'
              }
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={resetFilters}
                    >
                      Reset filters
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setApplyDialogOpen(true)}
                  >
                    Submit Leave Request
                  </Button>
                </div>
              }
            />
          }
        />
      )}

      <ApplyLeaveDialog
        open={applyDialogOpen}
        onOpenChange={setApplyDialogOpen}
        eligibleEmployees={eligibleSubmitEmployees}
        defaultEmployeeId={matchedSelfEmployeeId}
        onSubmitLeave={handleSubmitLeave}
      />

      <LeaveDecisionDialog
        open={decisionDialogState.open}
        onOpenChange={(open) =>
          setDecisionDialogState((prev) => ({ ...prev, open }))
        }
        mode={decisionDialogState.mode}
        request={decisionDialogState.request}
        employeeName={
          decisionDialogState.request
            ? (employeesById.get(decisionDialogState.request.employeeId)
                ?.fullName ?? decisionDialogState.request.employeeId)
            : ''
        }
        onConfirmDecision={handleConfirmDecision}
      />

      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null)
        }}
        title="Cancel pending leave request?"
        description={
          cancelTarget
            ? `Cancel request ${cancelTarget.id} (${cancelTarget.leaveType} leave from ${cancelTarget.startDate} to ${cancelTarget.endDate})?`
            : 'Cancel this pending leave request?'
        }
        confirmLabel="Cancel request"
        cancelLabel="Keep pending"
        destructive
        onConfirm={handleConfirmCancel}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        onOpenChange={setResetConfirmOpen}
        title="Restore initial synthetic leave requests?"
        description="This discards all local leave submissions, approvals, rejections, and cancellations."
        confirmLabel="Restore demo data"
        cancelLabel="Cancel"
        destructive
        onConfirm={handleResetDemoData}
      />
    </div>
  )
}
