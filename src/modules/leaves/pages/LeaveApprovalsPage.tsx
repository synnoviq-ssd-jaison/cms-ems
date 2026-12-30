import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  RefreshCw,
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
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { useLayoutContext } from '@/components/layout/layout-context'
import { formatShortCode } from '@/lib/business-codes'
import {
  formatUserAttribution,
  getUserAttributionParts,
  type AttributionUser,
} from '@/lib/user-attribution'
import { useAuth } from '@/modules/auth'
import {
  useLeaves,
  useReviewLeaveMutation,
} from '@/modules/leaves/hooks/useLeaves'
import type {
  LeaveDecision,
  ReviewStatus,
} from '@/modules/leaves/schemas/leaves.schemas'
import type { LeaveRecord } from '@/modules/leaves/services/leaves.service'
import {
  buildLeaveTypeOptions,
  calculateLeaveDays,
  canApproveOrRejectLeave,
  canReviewLeaveRequest,
  computeLeaveSummary,
  filterApprovalsQueue,
  formatKolkataBusinessDate,
  formatLeaveStatusLabel,
  formatLeaveTypeLabel,
  getLeaveStatusBadgeVariant,
} from '@/modules/leaves/utils/leave-helpers'
import { LeaveDecisionDialog } from '@/modules/leaves/components/LeaveDecisionDialog'
import { LeaveDetailsDrawerContent } from '@/modules/leaves/components/LeaveDetailsDrawerContent'
import {
  useDirectoryEmployees,
  useUserAttributionDirectory,
} from '@/modules/users/hooks/useEmployeeDirectory'
import type { EmployeeRecord } from '@/modules/users/types/users.types'
import { buildDirectoryDepartmentOptions } from '@/modules/users/utils/employee-directory'

type ApprovalStatusFilter = 'all' | ReviewStatus

const APPROVAL_STATUS_FILTER_OPTIONS: readonly FilterOption<ApprovalStatusFilter>[] =
  [
    { label: 'Pending Review', value: 'pending' },
    { label: 'Approved', value: 'approved' },
    { label: 'Rejected', value: 'rejected' },
    { label: 'All Decisions', value: 'all' },
  ]

function AuthorizedLeaveApprovalsWorkspace() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openDrawer, closeDrawer } = useLayoutContext()

  const allLeavesQuery = useLeaves({})
  const directoryQuery = useDirectoryEmployees({})
  const attributionQuery = useUserAttributionDirectory()
  const reviewLeaveMutation = useReviewLeaveMutation()

  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<string>('all')
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] =
    useState<ApprovalStatusFilter>('pending')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selectedLeaveId, setSelectedLeaveId] = useState<string | null>(null)

  const [decisionDialogState, setDecisionDialogState] = useState<{
    open: boolean
    decision: LeaveDecision
    leave: LeaveRecord | null
  }>({ open: false, decision: 'approved', leave: null })
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const isDepartmentLead = user?.role === 'dept_lead'
  const employees = useMemo(
    () => directoryQuery.data ?? [],
    [directoryQuery.data],
  )

  const employeesById = useMemo(() => {
    const map = new Map<string, EmployeeRecord>()
    for (const employee of employees) {
      map.set(employee.id, employee)
    }
    return map
  }, [employees])

  const attributionById = useMemo(() => {
    const map = new Map<string, AttributionUser>()
    for (const entry of attributionQuery.data ?? []) {
      map.set(entry.id, entry)
    }
    for (const employee of employees) {
      map.set(employee.id, employee)
    }
    return map
  }, [attributionQuery.data, employees])

  const departmentOptions = useMemo<readonly FilterOption<string>[]>(() => {
    if (isDepartmentLead && user?.department?.trim()) {
      return [{ label: user.department, value: user.department }]
    }
    return buildDirectoryDepartmentOptions(employees)
  }, [isDepartmentLead, user, employees])

  const allLeaves = useMemo(
    () => allLeavesQuery.data ?? [],
    [allLeavesQuery.data],
  )

  const scopedAllLeaves = useMemo(
    () =>
      filterApprovalsQueue(allLeaves, employeesById, user, {
        searchQuery: '',
        department: 'all',
        leaveType: 'all',
        status: 'all',
        dateFrom: '',
        dateTo: '',
      }),
    [allLeaves, employeesById, user],
  )

  const activeSourceLeaves = useMemo(
    () =>
      statusFilter === 'pending'
        ? allLeaves.filter((leave) => leave.status === 'pending')
        : allLeaves,
    [allLeaves, statusFilter],
  )

  const filteredQueue = useMemo(
    () =>
      filterApprovalsQueue(activeSourceLeaves, employeesById, user, {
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
      activeSourceLeaves,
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
    () => computeLeaveSummary(scopedAllLeaves),
    [scopedAllLeaves],
  )

  const leaveTypeOptions = useMemo(
    () => buildLeaveTypeOptions(allLeaves),
    [allLeaves],
  )

  const activeQuery = allLeavesQuery

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    (!isDepartmentLead && departmentFilter !== 'all') ||
    leaveTypeFilter !== 'all' ||
    statusFilter !== 'pending' ||
    dateFrom.length > 0 ||
    dateTo.length > 0

  const resetFilters = () => {
    setSearchQuery('')
    setDepartmentFilter('all')
    setLeaveTypeFilter('all')
    setStatusFilter('pending')
    setDateFrom('')
    setDateTo('')
  }

  const openDecisionDialog = useCallback(
    (leave: LeaveRecord, decision: LeaveDecision) => {
      setErrorMessage(null)
      setDecisionDialogState({ open: true, decision, leave })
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

  const inspectLeave = useCallback(
    (leave: LeaveRecord) => {
      const employee = employeesById.get(leave.user_id)
      const reviewerName = leave.approved_by
        ? formatUserAttribution(leave.approved_by, attributionById, 'N/A')
        : undefined
      const canReview = canReviewLeaveRequest(user, leave, employee)
      setSelectedLeaveId(leave.id)
      openDrawer({
        title: `${formatLeaveTypeLabel(leave.leave_type)} Leave`,
        subtitle: `${employee?.full_name ?? leave.user_id} · ${formatLeaveStatusLabel(leave.status)}`,
        content: (
          <LeaveDetailsDrawerContent
            leave={leave}
            employee={employee}
            reviewerName={reviewerName}
            canApproveOrReject={canReview}
            canArchive={false}
            onApprove={(target) => openDecisionDialog(target, 'approved')}
            onReject={(target) => openDecisionDialog(target, 'rejected')}
            onArchive={() => {}}
            onViewEmployeeProfile={openEmployeeProfile}
            onViewEmployeeLeaveHistory={openEmployeeLeaveHistory}
          />
        ),
      })
    },
    [
      attributionById,
      employeesById,
      user,
      openDrawer,
      openDecisionDialog,
      openEmployeeProfile,
      openEmployeeLeaveHistory,
    ],
  )

  const handleConfirmDecision = async (
    leaveId: string,
    decision: LeaveDecision,
    note?: string,
  ) => {
    setErrorMessage(null)
    await reviewLeaveMutation.mutateAsync({ leave_id: leaveId, decision, note })
    const targetLeave = activeSourceLeaves.find((item) => item.id === leaveId)
    const employeeName = targetLeave
      ? (employeesById.get(targetLeave.user_id)?.full_name ??
        targetLeave.user_id)
      : leaveId
    setFeedbackMessage(
      `${decision === 'approved' ? 'Approved' : 'Rejected'} leave request ${leaveId} for ${employeeName}.`,
    )
    closeDrawer()
  }

  const columns: readonly DataTableColumn<LeaveRecord>[] = [
    {
      key: 'employee',
      header: 'Employee',
      cell: (leave) => {
        const employee = employeesById.get(leave.user_id)
        const parts = getUserAttributionParts(leave.user_id, attributionById, 'N/A')
        return (
          <div className="min-w-40">
            <p className="font-medium text-foreground">
              {employee?.full_name ?? parts.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {parts.employeeId} · {parts.position}
            </p>
          </div>
        )
      },
    },
    {
      key: 'department',
      header: 'Department',
      cell: (leave) => (
        <span className="text-foreground">
          {employeesById.get(leave.user_id)?.department ?? 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'leave_type',
      header: 'Leave Type',
      cell: (leave) => (
        <span className="font-medium text-foreground">
          {formatLeaveTypeLabel(leave.leave_type)}
        </span>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      cell: (leave) => (
        <div className="min-w-32 text-xs tabular-nums">
          <p className="text-foreground">{leave.start_date}</p>
          <p className="text-muted-foreground">to {leave.end_date}</p>
        </div>
      ),
    },
    {
      key: 'days',
      header: 'Total Days',
      cell: (leave) => {
        const days = calculateLeaveDays(leave.start_date, leave.end_date)
        return (
          <span className="text-xs font-medium text-foreground tabular-nums">
            {days} {days === 1 ? 'day' : 'days'}
          </span>
        )
      },
    },
    {
      key: 'submitted',
      header: 'Submitted',
      cell: (leave) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatKolkataBusinessDate(leave.created_at)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (leave) => (
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={getLeaveStatusBadgeVariant(leave.status)}>
              {formatLeaveStatusLabel(leave.status)}
            </Badge>
            <span className="font-mono text-[11px] text-muted-foreground">
              {formatShortCode('LV', leave.id, leave.short_code)}
            </span>
          </div>
          {leave.status === 'approved' && leave.payment_classification ? (
            <p className="text-[11px] text-muted-foreground">
              {leave.payment_classification === 'paid'
                ? `Paid (${leave.paid_days ?? 0}d)`
                : leave.payment_classification === 'partially_paid'
                  ? `Partially Paid (${leave.paid_days ?? 0}d paid / ${leave.unpaid_days ?? 0}d unpaid)`
                  : `Unpaid (${leave.unpaid_days ?? 0}d)`}
            </p>
          ) : null}
          {leave.approved_by ? (
            <p className="text-[11px] text-muted-foreground">
              by {formatUserAttribution(leave.approved_by, attributionById, 'N/A')}
            </p>
          ) : leave.status === 'pending' ? (
            <p className="text-[11px] text-muted-foreground">Actioned By: Pending</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (leave) => {
        const employee = employeesById.get(leave.user_id)
        const canReview = canReviewLeaveRequest(user, leave, employee)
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
                    openDecisionDialog(leave, 'approved')
                  }}
                  aria-label={`Approve ${leave.id}`}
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
                    openDecisionDialog(leave, 'rejected')
                  }}
                  aria-label={`Reject ${leave.id}`}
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
                inspectLeave(leave)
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
        description="Review, approve, or reject employee leave requests through the authorized review_leave workflow."
        badge={
          isDepartmentLead && user?.department ? (
            <Badge variant="info">Department Scope: {user.department}</Badge>
          ) : (
            <Badge variant="info">All Departments</Badge>
          )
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

      <section aria-label="Leave approval summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryCard
            title="Pending Approvals"
            value={allLeavesQuery.isLoading ? '...' : summary.pending}
            subtitle="Requests awaiting reviewer decision"
            tone="warning"
            icon={<CalendarClock className="size-5" />}
          />
          <SummaryCard
            title="Approved Requests"
            value={allLeavesQuery.isLoading ? '...' : summary.approved}
            subtitle="Approved within your review scope"
            tone="success"
            icon={<CalendarCheck2 className="size-5" />}
          />
          <SummaryCard
            title="Rejected Requests"
            value={allLeavesQuery.isLoading ? '...' : summary.rejected}
            subtitle="Declined within your review scope"
            icon={<CalendarX2 className="size-5" />}
          />
        </div>
      </section>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search by employee name, ID, or leave ID..."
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
                options={leaveTypeOptions}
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
              {filteredQueue.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {activeQuery.isLoading ? (
        <LoadingState label="Loading approval queue..." rows={5} />
      ) : activeQuery.isError ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {activeQuery.error instanceof Error
                ? activeQuery.error.message
                : 'Unable to load approval queue.'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void activeQuery.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      ) : (
        <DataTable
          data={filteredQueue}
          columns={columns}
          getRowKey={(leave) => leave.id}
          selectedKey={selectedLeaveId}
          onRowClick={inspectLeave}
          caption="Leave requests awaiting review"
          emptyState={
            <EmptyState
              icon={<ClipboardCheck className="size-5" />}
              title={
                statusFilter === 'pending'
                  ? 'No pending approvals'
                  : 'No matching approval records'
              }
              description={
                statusFilter === 'pending'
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
                    onClick={() => setStatusFilter('all')}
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
        decision={decisionDialogState.decision}
        leave={decisionDialogState.leave}
        employeeName={
          decisionDialogState.leave
            ? (employeesById.get(decisionDialogState.leave.user_id)
                ?.full_name ?? decisionDialogState.leave.user_id)
            : ''
        }
        isSubmittingExternal={reviewLeaveMutation.isPending}
        onConfirmDecision={handleConfirmDecision}
      />
    </div>
  )
}

export function LeaveApprovalsPage() {
  const navigate = useNavigate()
  const { user } = useAuth()

  if (!canApproveOrRejectLeave(user?.role)) {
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

  return <AuthorizedLeaveApprovalsWorkspace />
}
