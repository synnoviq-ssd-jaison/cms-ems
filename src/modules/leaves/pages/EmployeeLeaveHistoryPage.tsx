import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarX2,
  CheckCircle2,
  Lock,
  Plus,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/shared/PageHeader'
import { SummaryCard } from '@/components/shared/SummaryCard'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusFilter, type FilterOption } from '@/components/shared/StatusFilter'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { useLayoutContext } from '@/components/layout/layout-context'
import { useAuth } from '@/modules/auth'
import { canViewEmployeeLeaveDetails } from '@/modules/users/utils/employee-profile'
import {
  LEAVE_STATUS_OPTIONS,
  LEAVE_TYPE_OPTIONS,
} from '@/modules/leaves/services/leaves.mock'
import {
  approveLeaveRequest,
  cancelLeaveRequest,
  createLeaveRequest,
  rejectLeaveRequest,
  useLeaveStore,
} from '@/modules/leaves/services/leaves.store'
import {
  canCancelLeaveRequest,
  canReviewLeaveRequest,
  canSubmitLeaveForEmployee,
  computeLeaveSummary,
  filterEmployeeLeaveHistory,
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

export function EmployeeLeaveHistoryPage() {
  const { employeeId } = useParams<{ employeeId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openDrawer, closeDrawer } = useLayoutContext()
  const { requests, employees } = useLeaveStore()

  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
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
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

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

  const canViewHistory = useMemo(
    () => (employee ? canViewEmployeeLeaveDetails(user, employee) : false),
    [user, employee],
  )

  const employeeRequests = useMemo(
    () =>
      employee
        ? requests.filter((request) => request.employeeId === employee.id)
        : [],
    [requests, employee],
  )

  const filteredRequests = useMemo(
    () =>
      employee
        ? filterEmployeeLeaveHistory(requests, employee.id, {
            searchQuery,
            leaveType: leaveTypeFilter,
            status: statusFilter,
            dateFrom,
            dateTo,
          })
        : [],
    [
      requests,
      employee,
      searchQuery,
      leaveTypeFilter,
      statusFilter,
      dateFrom,
      dateTo,
    ],
  )

  const summary = useMemo(
    () => computeLeaveSummary(employeeRequests),
    [employeeRequests],
  )

  const canSubmitForEmployee = useMemo(
    () =>
      employee ? canSubmitLeaveForEmployee(user, employee, employees) : false,
    [user, employee, employees],
  )

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    leaveTypeFilter !== 'All' ||
    statusFilter !== 'All' ||
    dateFrom.length > 0 ||
    dateTo.length > 0

  const resetFilters = () => {
    setSearchQuery('')
    setLeaveTypeFilter('All')
    setStatusFilter('All')
    setDateFrom('')
    setDateTo('')
  }

  const openEmployeeProfile = useCallback(
    (targetId: string) => {
      closeDrawer()
      navigate(`/employees/${targetId}`)
    },
    [closeDrawer, navigate],
  )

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

  const inspectRequest = useCallback(
    (request: LeaveRequest) => {
      if (!employee) return
      const canReview = canReviewLeaveRequest(user, request, employee)
      const canCancel = canCancelLeaveRequest(user, request, employee)
      setSelectedRequestId(request.id)
      openDrawer({
        title: `${request.leaveType} Leave · ${request.id}`,
        subtitle: `${employee.fullName} · ${request.status}`,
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
          />
        ),
      })
    },
    [
      employee,
      user,
      openDrawer,
      openDecisionDialog,
      openCancelConfirm,
      openEmployeeProfile,
    ],
  )

  const handleSubmitLeave = (input: CreateLeaveRequestInput) => {
    setErrorMessage(null)
    const created = createLeaveRequest(input, user, employees)
    setFeedbackMessage(
      `Submitted leave request ${created.id} (${created.days} ${created.days === 1 ? 'day' : 'days'}).`,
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

    setFeedbackMessage(
      `${mode === 'approve' ? 'Approved' : 'Rejected'} leave request ${updated.id}.`,
    )
    inspectRequest(updated)
  }

  const handleConfirmCancel = () => {
    if (!cancelTarget || !employee) return
    setErrorMessage(null)
    try {
      const updated = cancelLeaveRequest(cancelTarget.id, user, employee)
      setFeedbackMessage(`Cancelled leave request ${updated.id}.`)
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

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Employee Leave History"
          description="Loading employee leave records..."
          actions={
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/employees')}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Back to Employee Directory</span>
            </Button>
          }
        />
        <LoadingState label="Loading employee leave history..." rows={5} />
      </div>
    )
  }

  if (!employee) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Employee Leave History"
          description="Unable to locate the requested employee record."
          actions={
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/employees')}
            >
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
                <code className="font-mono">{employeeId ?? 'unknown'}</code>.
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => navigate('/employees')}
          >
            Return to Directory
          </Button>
        </div>
      </div>
    )
  }

  const columns: readonly DataTableColumn<LeaveRequest>[] = [
    {
      key: 'leaveType',
      header: 'Leave Type',
      cell: (request) => (
        <div className="min-w-28">
          <p className="font-medium text-foreground">{request.leaveType}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {request.id}
          </p>
        </div>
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
      header: 'Total Days',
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
          className="max-w-52 truncate text-xs text-muted-foreground"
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
      key: 'review',
      header: 'Review Info',
      cell: (request) => (
        <div className="min-w-36 text-xs">
          {request.reviewedBy ? (
            <>
              <p className="font-medium text-foreground">
                {request.reviewedBy}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {request.reviewedAt ?? 'Reviewed'}
              </p>
            </>
          ) : (
            <span className="text-muted-foreground">
              {request.status === 'Pending' ? 'Awaiting review' : '—'}
            </span>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${employee.fullName} — Leave History`}
        description={`${employee.jobTitle} · ${employee.department} · ${employee.id}`}
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge label={employee.activeStatus} />
            <StatusBadge label={employee.availability} />
            <Badge variant="warning">Local Demo State</Badge>
          </div>
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(`/employees/${employee.id}`)}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Back to Profile</span>
            </Button>
            {canViewHistory && canSubmitForEmployee ? (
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
            ) : null}
          </>
        }
      />

      <div
        role="note"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground"
      >
        <span>
          Viewing synthetic leave records for{' '}
          <Link
            to={`/employees/${employee.id}`}
            className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
          >
            {employee.fullName}
          </Link>{' '}
          ({employee.id}).
        </span>
        <Link
          to="/employees"
          className="font-medium text-foreground hover:underline"
        >
          All Employees
        </Link>
      </div>

      {!canViewHistory ? (
        <EmptyState
          icon={<Lock className="size-5" />}
          title="Leave history restricted"
          description="Employee leave history is visible only to the employee and authorized department leads, system managers, or directors."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate(`/employees/${employee.id}`)}
            >
              Return to Employee Profile
            </Button>
          }
        />
      ) : (
        <>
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

          {/* Summary Cards */}
          <section aria-label="Employee leave history summary">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard
                title="Total Leave Requests"
                value={summary.total}
                subtitle={`For ${employee.fullName}`}
                icon={<CalendarDays className="size-5" />}
              />
              <SummaryCard
                title="Approved Leaves"
                value={summary.approved}
                subtitle="Approved requests"
                tone="success"
                icon={<CalendarCheck2 className="size-5" />}
              />
              <SummaryCard
                title="Pending Leaves"
                value={summary.pending}
                subtitle="Awaiting review"
                tone="warning"
                icon={<CalendarClock className="size-5" />}
              />
              <SummaryCard
                title="Rejected Leaves"
                value={summary.rejected}
                subtitle="Declined requests"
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
                  placeholder="Search by request ID, reason, or reviewer..."
                  ariaLabel="Search employee leave history"
                  className="lg:max-w-sm"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <StatusFilter
                    id="history-type-filter"
                    label="Type"
                    value={leaveTypeFilter}
                    options={LEAVE_TYPE_FILTER_OPTIONS}
                    onChange={setLeaveTypeFilter}
                  />
                  <StatusFilter
                    id="history-status-filter"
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
                      htmlFor="history-date-from"
                      className="text-xs font-medium whitespace-nowrap text-muted-foreground"
                    >
                      From
                    </label>
                    <Input
                      id="history-date-from"
                      type="date"
                      value={dateFrom}
                      onChange={(event) => setDateFrom(event.target.value)}
                      className="h-9 w-40"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="history-date-to"
                      className="text-xs font-medium whitespace-nowrap text-muted-foreground"
                    >
                      To
                    </label>
                    <Input
                      id="history-date-to"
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
                  {filteredRequests.length} of {employeeRequests.length} shown
                </span>
              </div>
            </CardContent>
          </Card>

          <DataTable
            data={filteredRequests}
            columns={columns}
            getRowKey={(request) => request.id}
            selectedKey={selectedRequestId}
            onRowClick={inspectRequest}
            caption={`Leave history for ${employee.fullName}`}
            emptyState={
              <EmptyState
                icon={<CalendarDays className="size-5" />}
                title={
                  employeeRequests.length === 0
                    ? 'No leave history recorded'
                    : 'No matching leave history'
                }
                description={
                  employeeRequests.length === 0
                    ? `${employee.fullName} has no synthetic leave requests on record.`
                    : 'No leave requests match your selected filters for this employee.'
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
                  ) : canSubmitForEmployee ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setApplyDialogOpen(true)}
                    >
                      Submit Leave Request
                    </Button>
                  ) : undefined
                }
              />
            }
          />
        </>
      )}

      {employee ? (
        <ApplyLeaveDialog
          open={applyDialogOpen}
          onOpenChange={setApplyDialogOpen}
          eligibleEmployees={[employee]}
          defaultEmployeeId={employee.id}
          onSubmitLeave={handleSubmitLeave}
        />
      ) : null}

      <LeaveDecisionDialog
        open={decisionDialogState.open}
        onOpenChange={(open) =>
          setDecisionDialogState((prev) => ({ ...prev, open }))
        }
        mode={decisionDialogState.mode}
        request={decisionDialogState.request}
        employeeName={employee.fullName}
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
    </div>
  )
}
