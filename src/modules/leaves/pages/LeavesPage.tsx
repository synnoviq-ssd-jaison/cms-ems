import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Archive,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarX2,
  CheckCircle2,
  Plus,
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
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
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
  useArchiveLeaveMutation,
  useCreateLeaveMutation,
  useLeaves,
  useMyLeaves,
  useReviewLeaveMutation,
} from '@/modules/leaves/hooks/useLeaves'
import type {
  CreateLeavePayload,
  LeaveDecision,
  ReviewStatus,
} from '@/modules/leaves/schemas/leaves.schemas'
import type { LeaveRecord } from '@/modules/leaves/services/leaves.service'
import {
  buildLeaveTypeOptions,
  calculateLeaveDays,
  canArchiveLeaveRequest,
  canReviewLeaveRequest,
  computeLeaveSummary,
  filterLeaveRecords,
  formatKolkataBusinessDate,
  formatLeaveStatusLabel,
  formatLeaveTypeLabel,
  getLeaveStatusBadgeVariant,
} from '@/modules/leaves/utils/leave-helpers'
import { ApplyLeaveDialog } from '@/modules/leaves/components/ApplyLeaveDialog'
import { LeaveDecisionDialog } from '@/modules/leaves/components/LeaveDecisionDialog'
import { LeaveDetailsDrawerContent } from '@/modules/leaves/components/LeaveDetailsDrawerContent'
import {
  useDirectoryEmployees,
  useUserAttributionDirectory,
} from '@/modules/users/hooks/useEmployeeDirectory'
import type { EmployeeRecord } from '@/modules/users/types/users.types'
import { buildDirectoryDepartmentOptions } from '@/modules/users/utils/employee-directory'

type LeaveStatusFilter = 'all' | ReviewStatus

const LEAVE_STATUS_FILTER_OPTIONS: readonly FilterOption<LeaveStatusFilter>[] = [
  { label: 'All statuses', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
]

function LeavesWorkspace({
  leaves,
  isLoading,
  isError,
  error,
  onRetry,
}: {
  leaves: readonly LeaveRecord[]
  isLoading: boolean
  isError: boolean
  error: unknown
  onRetry: () => void
}) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { openDrawer, closeDrawer } = useLayoutContext()

  const directoryQuery = useDirectoryEmployees({})
  const attributionQuery = useUserAttributionDirectory()
  const createLeaveMutation = useCreateLeaveMutation(user?.id)
  const reviewLeaveMutation = useReviewLeaveMutation()
  const archiveLeaveMutation = useArchiveLeaveMutation()

  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<string>('all')
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<LeaveStatusFilter>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selectedLeaveId, setSelectedLeaveId] = useState<string | null>(null)

  const [applyDialogOpen, setApplyDialogOpen] = useState(false)
  const [decisionDialogState, setDecisionDialogState] = useState<{
    open: boolean
    decision: LeaveDecision
    leave: LeaveRecord | null
  }>({ open: false, decision: 'approved', leave: null })
  const [archiveTarget, setArchiveTarget] = useState<LeaveRecord | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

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

  const departmentOptions = useMemo<readonly FilterOption<string>[]>(
    () => buildDirectoryDepartmentOptions(employees),
    [employees],
  )

  const leaveTypeOptions = useMemo(
    () => buildLeaveTypeOptions(leaves),
    [leaves],
  )

  const filteredLeaves = useMemo(
    () =>
      filterLeaveRecords(leaves, employeesById, {
        searchQuery,
        department: departmentFilter,
        leaveType: leaveTypeFilter,
        status: statusFilter,
        dateFrom,
        dateTo,
      }),
    [
      leaves,
      employeesById,
      searchQuery,
      departmentFilter,
      leaveTypeFilter,
      statusFilter,
      dateFrom,
      dateTo,
    ],
  )

  const summary = useMemo(() => computeLeaveSummary(leaves), [leaves])

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    departmentFilter !== 'all' ||
    leaveTypeFilter !== 'all' ||
    statusFilter !== 'all' ||
    dateFrom.length > 0 ||
    dateTo.length > 0

  const resetFilters = () => {
    setSearchQuery('')
    setDepartmentFilter('all')
    setLeaveTypeFilter('all')
    setStatusFilter('all')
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

  const openArchiveConfirm = useCallback((leave: LeaveRecord) => {
    setErrorMessage(null)
    setArchiveTarget(leave)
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

  const inspectLeave = useCallback(
    (leave: LeaveRecord) => {
      const employee = employeesById.get(leave.user_id)
      const reviewerName = leave.approved_by
        ? formatUserAttribution(leave.approved_by, attributionById, 'N/A')
        : undefined
      const canReview = canReviewLeaveRequest(user, leave, employee)
      const canArchive = canArchiveLeaveRequest(user, leave)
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
            canArchive={canArchive}
            onApprove={(target) => openDecisionDialog(target, 'approved')}
            onReject={(target) => openDecisionDialog(target, 'rejected')}
            onArchive={openArchiveConfirm}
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
      openArchiveConfirm,
      openEmployeeProfile,
      openEmployeeLeaveHistory,
    ],
  )

  const handleCreateLeave = async (input: CreateLeavePayload) => {
    setErrorMessage(null)
    const created = await createLeaveMutation.mutateAsync(input)
    const days = calculateLeaveDays(created.start_date, created.end_date)
    setFeedbackMessage(
      `Submitted ${formatLeaveTypeLabel(created.leave_type)} leave request (${days} ${days === 1 ? 'day' : 'days'}).`,
    )
    inspectLeave(created)
  }

  const handleConfirmDecision = async (
    leaveId: string,
    decision: LeaveDecision,
    note?: string,
  ) => {
    setErrorMessage(null)
    await reviewLeaveMutation.mutateAsync({ leave_id: leaveId, decision, note })
    setFeedbackMessage(
      `${decision === 'approved' ? 'Approved' : 'Rejected'} leave request ${leaveId}.`,
    )
    closeDrawer()
  }

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return
    setErrorMessage(null)
    try {
      await archiveLeaveMutation.mutateAsync(archiveTarget.id)
      setFeedbackMessage(`Archived leave request ${archiveTarget.id}.`)
      closeDrawer()
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to archive leave request.',
      )
    } finally {
      setArchiveTarget(null)
    }
  }

  const columns: readonly DataTableColumn<LeaveRecord>[] = [
    {
      key: 'employee',
      header: 'Employee',
      cell: (leave) => {
        const employee = employeesById.get(leave.user_id)
        return (
          <div className="min-w-40">
            <p className="font-medium text-foreground">
              {employee?.full_name ??
                (leave.user_id === user?.id ? user.full_name : 'N/A')}
            </p>
            <p className="text-xs text-muted-foreground">
              {(() => {
                const parts = getUserAttributionParts(
                  leave.user_id,
                  attributionById,
                  'N/A',
                )
                return `${parts.employeeId} · ${parts.position}`
              })()}
            </p>
          </div>
        )
      },
    },
    {
      key: 'department',
      header: 'Department',
      cell: (leave) => {
        const employee = employeesById.get(leave.user_id)
        const dept =
          employee?.department ??
          (leave.user_id === user?.id ? user.department : undefined)
        return <span className="text-foreground">{dept || 'Unassigned'}</span>
      },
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
      header: 'Days',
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
      key: 'status',
      header: 'Status',
      cell: (leave) => (
        <div className="space-y-1">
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
        </div>
      ),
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
      key: 'reviewer',
      header: 'Actioned By',
      cell: (leave) => (
        <span className="text-xs text-muted-foreground">
          {leave.approved_by
            ? formatUserAttribution(leave.approved_by, attributionById, 'N/A')
            : leave.status === 'pending'
              ? 'Pending'
              : 'N/A'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (leave) => {
        const employee = employeesById.get(leave.user_id)
        const canReview = canReviewLeaveRequest(user, leave, employee)
        const canArchive = canArchiveLeaveRequest(user, leave)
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

            {canArchive ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(event) => {
                  event.stopPropagation()
                  openArchiveConfirm(leave)
                }}
                aria-label={`Archive ${leave.id}`}
              >
                <Archive aria-hidden="true" className="size-3.5" />
                <span>Archive</span>
              </Button>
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
        description="Submit, track, and manage employee leave requests."
        actions={
          <Button
            type="button"
            disabled={!user?.id}
            onClick={() => {
              setErrorMessage(null)
              setApplyDialogOpen(true)
            }}
          >
            <Plus aria-hidden="true" className="size-4" />
            <span>Submit Leave Request</span>
          </Button>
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

      <section aria-label="Leave request summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Requests"
            value={isLoading ? '...' : summary.total}
            subtitle="Authorized leave requests"
            icon={<CalendarDays className="size-5" />}
          />
          <SummaryCard
            title="Pending Requests"
            value={isLoading ? '...' : summary.pending}
            subtitle="Awaiting review"
            tone="warning"
            icon={<CalendarClock className="size-5" />}
          />
          <SummaryCard
            title="Approved Requests"
            value={isLoading ? '...' : summary.approved}
            subtitle="Approved leave requests"
            tone="success"
            icon={<CalendarCheck2 className="size-5" />}
          />
          <SummaryCard
            title="Rejected Requests"
            value={isLoading ? '...' : summary.rejected}
            subtitle="Declined leave requests"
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
                options={leaveTypeOptions}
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
              {filteredLeaves.length} of {leaves.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <LoadingState label="Loading leave requests..." rows={5} />
      ) : isError ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {error instanceof Error
                ? error.message
                : 'Unable to load leave requests.'}
            </span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      ) : (
        <DataTable
          data={filteredLeaves}
          columns={columns}
          getRowKey={(leave) => leave.id}
          selectedKey={selectedLeaveId}
          onRowClick={inspectLeave}
          caption="Leave requests"
          emptyState={
            <EmptyState
              icon={<CalendarDays className="size-5" />}
              title={
                leaves.length === 0
                  ? 'No leave requests submitted'
                  : 'No matching leave requests'
              }
              description={
                leaves.length === 0
                  ? 'Submit a leave request to track approvals.'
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
                    disabled={!user?.id}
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
        employeeName={user?.full_name ?? 'Authenticated User'}
        department={user?.department ?? 'Unassigned'}
        isSubmittingExternal={createLeaveMutation.isPending}
        onSubmitLeave={handleCreateLeave}
      />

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

      <ConfirmDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null)
        }}
        title="Archive pending leave request?"
        description={
          archiveTarget
            ? `Archive ${formatLeaveTypeLabel(archiveTarget.leave_type)} leave (${archiveTarget.start_date} to ${archiveTarget.end_date})?`
            : 'Archive this pending leave request?'
        }
        confirmLabel="Archive"
        cancelLabel="Cancel"
        destructive
        onConfirm={() => {
          void handleConfirmArchive()
        }}
      />
    </div>
  )
}

function EmployeeLeavesContainer({ userId }: { userId: string }) {
  const query = useMyLeaves(userId)
  return (
    <LeavesWorkspace
      leaves={query.data ?? []}
      isLoading={query.isLoading}
      isError={query.isError}
      error={query.error}
      onRetry={() => {
        void query.refetch()
      }}
    />
  )
}

function TeamLeavesContainer() {
  const query = useLeaves({})
  return (
    <LeavesWorkspace
      leaves={query.data ?? []}
      isLoading={query.isLoading}
      isError={query.isError}
      error={query.error}
      onRetry={() => {
        void query.refetch()
      }}
    />
  )
}

export function LeavesPage() {
  const { user } = useAuth()

  if (user?.role === 'employee' && user.id) {
    return <EmployeeLeavesContainer userId={user.id} />
  }

  return <TeamLeavesContainer />
}
