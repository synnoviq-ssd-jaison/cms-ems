import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  ClipboardCheck,
  Lock,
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
import { LEAVE_TYPE_OPTIONS } from '@/modules/leaves/services/leaves.mock'
import {
  approveLeaveRequest,
  rejectLeaveRequest,
  resetLeavesDemoStore,
  useLeaveStore,
} from '@/modules/leaves/services/leaves.store'
import {
  canApproveOrRejectLeave,
  canReviewLeaveRequest,
  computeLeaveSummary,
  filterApprovalsQueue,
  getLeaveStatusBadgeVariant,
} from '@/modules/leaves/utils/leave-helpers'
import {
  LeaveDecisionDialog,
  type LeaveDecisionMode,
} from '@/modules/leaves/components/LeaveDecisionDialog'
import { LeaveDetailsDrawerContent } from '@/modules/leaves/components/LeaveDetailsDrawerContent'
import type {
  LeaveRequest,
  LeaveStatus,
  LeaveType,
} from '@/modules/leaves/types/leave.types'
import { EMPLOYEE_DEPARTMENTS } from '@/modules/users/services/employees.mock'
import { buildDepartmentOptions } from '@/modules/users/utils/employee-directory'
import type { Employee } from '@/modules/users/types/employee.types'

type LeaveTypeFilter = 'All' | LeaveType
type ApprovalStatusFilter = 'All' | Exclude<LeaveStatus, 'Cancelled'>

const LEAVE_TYPE_FILTER_OPTIONS: readonly FilterOption<LeaveTypeFilter>[] = [
  { label: 'All types', value: 'All' },
  ...LEAVE_TYPE_OPTIONS.map((type) => ({ label: type, value: type })),
]

const APPROVAL_STATUS_FILTER_OPTIONS: readonly FilterOption<ApprovalStatusFilter>[] =
  [
    { label: 'Pending Review', value: 'Pending' },
    { label: 'Approved', value: 'Approved' },
    { label: 'Rejected', value: 'Rejected' },
    { label: 'All Decisions', value: 'All' },
  ]

export function LeaveApprovalsPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openDrawer, closeDrawer } = useLayoutContext()
  const { requests, hasDemoChanges, employees } = useLeaveStore()

  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<string>('All')
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<LeaveTypeFilter>('All')
  const [statusFilter, setStatusFilter] =
    useState<ApprovalStatusFilter>('Pending')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    null,
  )

  const [decisionDialogState, setDecisionDialogState] = useState<{
    open: boolean
    mode: LeaveDecisionMode
    request: LeaveRequest | null
  }>({ open: false, mode: 'approve', request: null })

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsLoading(false)
    }, 100)
    return () => window.clearTimeout(timer)
  }, [])

  const isAuthorizedReviewer = canApproveOrRejectLeave(user?.role)
  const isDepartmentLead = user?.role === 'dept_lead'

  const employeesById = useMemo(() => {
    const map = new Map<string, Employee>()
    for (const employee of employees) {
      map.set(employee.id, employee)
    }
    return map
  }, [employees])

  const departmentOptions = useMemo<readonly FilterOption<string>[]>(() => {
    if (isDepartmentLead && user?.department?.trim()) {
      return [{ label: user.department, value: user.department }]
    }
    return buildDepartmentOptions(EMPLOYEE_DEPARTMENTS, employees)
  }, [isDepartmentLead, user?.department, employees])

  const scopedRequests = useMemo(
    () =>
      filterApprovalsQueue(requests, employeesById, user, {
        searchQuery: '',
        department: 'All',
        leaveType: 'All',
        status: 'All',
        dateFrom: '',
        dateTo: '',
      }).filter((request) => request.status !== 'Cancelled'),
    [requests, employeesById, user],
  )

  const filteredQueue = useMemo(
    () =>
      filterApprovalsQueue(scopedRequests, employeesById, user, {
        searchQuery,
        department:
          isDepartmentLead && user?.department?.trim()
            ? user.department
            : departmentFilter,
        leaveType: leaveTypeFilter,
        status: statusFilter,
        dateFrom,
        dateTo,
      }),
    [
      scopedRequests,
      employeesById,
      user,
      searchQuery,
      isDepartmentLead,
      departmentFilter,
      leaveTypeFilter,
      statusFilter,
      dateFrom,
      dateTo,
    ],
  )

  const summary = useMemo(
    () => computeLeaveSummary(scopedRequests),
    [scopedRequests],
  )

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    (!isDepartmentLead && departmentFilter !== 'All') ||
    leaveTypeFilter !== 'All' ||
    statusFilter !== 'Pending' ||
    dateFrom.length > 0 ||
    dateTo.length > 0

  const resetFilters = () => {
    setSearchQuery('')
    setDepartmentFilter('All')
    setLeaveTypeFilter('All')
    setStatusFilter('Pending')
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
      setSelectedRequestId(request.id)
      openDrawer({
        title: `${request.leaveType} Leave · ${request.id}`,
        subtitle: `${employee?.fullName ?? request.employeeId} · ${request.status}`,
        content: (
          <LeaveDetailsDrawerContent
            request={request}
            employee={employee}
            canApproveOrReject={canReview}
            canCancel={false}
            onApprove={(target) => openDecisionDialog(target, 'approve')}
            onReject={(target) => openDecisionDialog(target, 'reject')}
            onCancelRequest={() => {}}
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
      openEmployeeProfile,
      openEmployeeLeaveHistory,
    ],
  )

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
      `${mode === 'approve' ? 'Approved' : 'Rejected'} ${updated.id} for ${employee?.fullName ?? updated.employeeId} — reviewed by ${updated.reviewedBy ?? 'Reviewer'} on ${updated.reviewedAt ?? 'today'}.`,
    )
    inspectRequest(updated)
  }

  const handleResetDemoData = () => {
    resetLeavesDemoStore()
    setSelectedRequestId(null)
    setErrorMessage(null)
    closeDrawer()
    setFeedbackMessage('Restored initial synthetic leave approval queue.')
  }

  if (!isAuthorizedReviewer) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Leave Approval Management"
          description="Reviewer workspace for pending employee leave requests."
        />
        <EmptyState
          icon={<Lock className="size-5" />}
          title="Reviewer access required"
          description="Only directors, system managers, and department leads can access Leave Approval Management."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/leaves')}
            >
              Go to Leave Management
            </Button>
          }
        />
      </div>
    )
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
          className="max-w-44 truncate text-xs text-muted-foreground"
        >
          {request.reason}
        </p>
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
      key: 'status',
      header: 'Status',
      cell: (request) => (
        <div className="space-y-0.5">
          <Badge variant={getLeaveStatusBadgeVariant(request.status)}>
            {request.status}
          </Badge>
          {request.reviewedBy ? (
            <p className="text-[11px] text-muted-foreground">
              by {request.reviewedBy}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (request) => {
        const employee = employeesById.get(request.employeeId)
        const canReview = canReviewLeaveRequest(user, request, employee)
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
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(event) => {
                event.stopPropagation()
                inspectRequest(request)
              }}
            >
              Inspect
            </Button>
          </div>
        )
      },
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Approval Management"
        description="Review, approve, or reject employee leave requests with confirmation and audit notes."
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            {isDepartmentLead && user?.department ? (
              <Badge variant="info">
                Department Scope: {user.department}
              </Badge>
            ) : (
              <Badge variant="info">All Departments</Badge>
            )}
            <Badge variant="warning">Local Demo State</Badge>
          </div>
        }
        actions={
          hasDemoChanges ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setResetConfirmOpen(true)}
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Reset Demo Data</span>
            </Button>
          ) : undefined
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

      {/* Summary Cards */}
      <section aria-label="Leave approval summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryCard
            title="Pending Approvals"
            value={summary.pending}
            subtitle="Requests awaiting reviewer decision"
            tone="warning"
            icon={<CalendarClock className="size-5" />}
          />
          <SummaryCard
            title="Approved Requests"
            value={summary.approved}
            subtitle="Approved within your review scope"
            tone="success"
            icon={<CalendarCheck2 className="size-5" />}
          />
          <SummaryCard
            title="Rejected Requests"
            value={summary.rejected}
            subtitle="Declined within your review scope"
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
              ariaLabel="Search leave approval queue"
              className="lg:max-w-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              <StatusFilter
                id="approvals-department-filter"
                label="Department"
                value={
                  isDepartmentLead && user?.department?.trim()
                    ? user.department
                    : departmentFilter
                }
                options={departmentOptions}
                onChange={setDepartmentFilter}
              />
              <StatusFilter
                id="approvals-type-filter"
                label="Type"
                value={leaveTypeFilter}
                options={LEAVE_TYPE_FILTER_OPTIONS}
                onChange={setLeaveTypeFilter}
              />
              <StatusFilter
                id="approvals-status-filter"
                label="Queue"
                value={statusFilter}
                options={APPROVAL_STATUS_FILTER_OPTIONS}
                onChange={setStatusFilter}
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="approvals-date-from"
                  className="text-xs font-medium whitespace-nowrap text-muted-foreground"
                >
                  From
                </label>
                <Input
                  id="approvals-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                  className="h-9 w-40"
                />
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="approvals-date-to"
                  className="text-xs font-medium whitespace-nowrap text-muted-foreground"
                >
                  To
                </label>
                <Input
                  id="approvals-date-to"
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
              {filteredQueue.length} of {scopedRequests.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <LoadingState label="Loading approval queue..." rows={5} />
      ) : (
        <DataTable
          data={filteredQueue}
          columns={columns}
          getRowKey={(request) => request.id}
          selectedKey={selectedRequestId}
          onRowClick={inspectRequest}
          caption="Leave requests awaiting or reviewed for approval"
          emptyState={
            <EmptyState
              icon={<ClipboardCheck className="size-5" />}
              title={
                statusFilter === 'Pending'
                  ? 'No pending approvals'
                  : 'No matching approval records'
              }
              description={
                statusFilter === 'Pending'
                  ? 'All leave requests within your review scope have been processed.'
                  : 'No leave requests match your current search or filter criteria.'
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
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setStatusFilter('All')}
                  >
                    View All Decisions
                  </Button>
                )
              }
            />
          }
        />
      )}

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
        open={resetConfirmOpen}
        onOpenChange={setResetConfirmOpen}
        title="Restore initial synthetic approval queue?"
        description="This discards all local approval and rejection decisions in this view."
        confirmLabel="Restore demo data"
        cancelLabel="Cancel"
        destructive
        onConfirm={handleResetDemoData}
      />
    </div>
  )
}
