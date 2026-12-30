import { useCallback, useMemo, useState } from 'react'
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
  RefreshCw,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatId, ID_PREFIXES } from '@/utils/formatId'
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
import {
  formatUserAttribution,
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
  filterEmployeeLeaveHistory,
  formatKolkataBusinessDate,
  formatLeaveStatusLabel,
  formatLeaveTypeLabel,
  getLeaveStatusBadgeVariant,
} from '@/modules/leaves/utils/leave-helpers'
import { ApplyLeaveDialog } from '@/modules/leaves/components/ApplyLeaveDialog'
import { LeaveDecisionDialog } from '@/modules/leaves/components/LeaveDecisionDialog'
import { LeaveDetailsDrawerContent } from '@/modules/leaves/components/LeaveDetailsDrawerContent'
import {
  useDirectoryEmployee,
  useDirectoryEmployees,
  useUserAttributionDirectory,
} from '@/modules/users/hooks/useEmployeeDirectory'
import type { EmployeeRecord } from '@/modules/users/types/users.types'
import { canViewEmployeeLeaveDetails } from '@/modules/users/utils/employee-profile'

type LeaveStatusFilter = 'all' | ReviewStatus

const LEAVE_STATUS_FILTER_OPTIONS: readonly FilterOption<LeaveStatusFilter>[] = [
  { label: 'All statuses', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
]

function EmployeeLeaveHistoryContent({
  employee,
  leaves,
  isLeavesLoading,
  isLeavesError,
  leavesError,
  onRetryLeaves,
}: {
  employee: EmployeeRecord
  leaves: readonly LeaveRecord[]
  isLeavesLoading: boolean
  isLeavesError: boolean
  leavesError: unknown
  onRetryLeaves: () => void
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

  const reviewersById = useMemo(() => {
    const map = new Map<string, EmployeeRecord>()
    for (const item of directoryQuery.data ?? []) {
      map.set(item.id, item)
    }
    return map
  }, [directoryQuery.data])

  const attributionById = useMemo(() => {
    const map = new Map<string, AttributionUser>()
    for (const entry of attributionQuery.data ?? []) {
      map.set(entry.id, entry)
    }
    for (const item of directoryQuery.data ?? []) {
      map.set(item.id, item)
    }
    return map
  }, [attributionQuery.data, directoryQuery.data])

  const leaveTypeOptions = useMemo(
    () => buildLeaveTypeOptions(leaves),
    [leaves],
  )

  const filteredLeaves = useMemo(
    () =>
      filterEmployeeLeaveHistory(leaves, employee.id, reviewersById, {
        searchQuery,
        leaveType: leaveTypeFilter,
        status: statusFilter,
        dateFrom,
        dateTo,
      }),
    [
      leaves,
      employee.id,
      reviewersById,
      searchQuery,
      leaveTypeFilter,
      statusFilter,
      dateFrom,
      dateTo,
    ],
  )

  const summary = useMemo(() => computeLeaveSummary(leaves), [leaves])
  const isSelf = user?.id === employee.id

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    leaveTypeFilter !== 'all' ||
    statusFilter !== 'all' ||
    dateFrom.length > 0 ||
    dateTo.length > 0

  const resetFilters = () => {
    setSearchQuery('')
    setLeaveTypeFilter('all')
    setStatusFilter('all')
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

  const inspectLeave = useCallback(
    (leave: LeaveRecord) => {
      const reviewerName = leave.approved_by
        ? formatUserAttribution(leave.approved_by, attributionById, 'N/A')
        : undefined
      const canReview = canReviewLeaveRequest(user, leave, employee)
      const canArchive = canArchiveLeaveRequest(user, leave)
      setSelectedLeaveId(leave.id)
      openDrawer({
        title: `${formatLeaveTypeLabel(leave.leave_type)} Leave`,
        subtitle: `${employee.full_name} · ${formatLeaveStatusLabel(leave.status)}`,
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
          />
        ),
      })
    },
    [
      attributionById,
      employee,
      user,
      openDrawer,
      openDecisionDialog,
      openArchiveConfirm,
      openEmployeeProfile,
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
      key: 'leave_type',
      header: 'Leave Type',
      cell: (leave) => (
        <div className="min-w-28">
          <p className="font-medium text-foreground">
            {formatLeaveTypeLabel(leave.leave_type)}
          </p>
          <p className="font-mono text-[11px] text-muted-foreground" title={leave.id}>
            {formatId(leave.id, ID_PREFIXES.LEAVE, leave.short_code)}
          </p>
        </div>
      ),
    },
    {
      key: 'start_date',
      header: 'Start Date',
      cell: (leave) => (
        <span className="text-xs text-foreground tabular-nums">
          {leave.start_date}
        </span>
      ),
    },
    {
      key: 'end_date',
      header: 'End Date',
      cell: (leave) => (
        <span className="text-xs text-foreground tabular-nums">
          {leave.end_date}
        </span>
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
      key: 'status',
      header: 'Status',
      cell: (leave) => (
        <Badge variant={getLeaveStatusBadgeVariant(leave.status)}>
          {formatLeaveStatusLabel(leave.status)}
        </Badge>
      ),
    },
    {
      key: 'submitted',
      header: 'Submitted Date',
      cell: (leave) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatKolkataBusinessDate(leave.created_at)}
        </span>
      ),
    },
    {
      key: 'reviewed',
      header: 'Review Details',
      cell: (leave) => (
        <div className="min-w-36 text-xs">
          {leave.status !== 'pending' ? (
            <>
              <p className="font-medium text-foreground">
                {leave.approved_by
                  ? formatUserAttribution(leave.approved_by, attributionById, 'N/A')
                  : 'Reviewed'}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {formatKolkataBusinessDate(leave.updated_at)}
              </p>
              {leave.rejection_note?.trim() ? (
                <p
                  className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground"
                  title={leave.rejection_note.trim()}
                >
                  {leave.status === 'rejected' ? 'Reason: ' : 'Note: '}
                  {leave.rejection_note.trim()}
                </p>
              ) : null}
            </>
          ) : (
            <span className="text-muted-foreground">Pending review</span>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${employee.full_name} — Leave History`}
        description={`${employee.department || 'Unassigned'} · ${employee.email}`}
        badge={<StatusBadge label={employee.is_active ? 'Active' : 'Inactive'} />}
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
            {isSelf ? (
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

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        <span>
          Leave history for{' '}
          <Link
            to={`/employees/${employee.id}`}
            className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
          >
            {employee.full_name}
          </Link>
        </span>
        <Link
          to="/employees"
          className="font-medium text-foreground hover:underline"
        >
          Employee Directory
        </Link>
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

      <section aria-label="Employee leave history summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Leave Requests"
            value={isLeavesLoading ? '...' : summary.total}
            subtitle={`For ${employee.full_name}`}
            icon={<CalendarDays className="size-5" />}
          />
          <SummaryCard
            title="Approved Leaves"
            value={isLeavesLoading ? '...' : summary.approved}
            subtitle="Approved requests"
            tone="success"
            icon={<CalendarCheck2 className="size-5" />}
          />
          <SummaryCard
            title="Pending Leaves"
            value={isLeavesLoading ? '...' : summary.pending}
            subtitle="Awaiting review"
            tone="warning"
            icon={<CalendarClock className="size-5" />}
          />
          <SummaryCard
            title="Rejected Leaves"
            value={isLeavesLoading ? '...' : summary.rejected}
            subtitle="Declined requests"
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
              placeholder="Search by leave ID, type, or reviewer..."
              ariaLabel="Search employee leave history"
              className="lg:max-w-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              <StatusFilter
                id="history-type-filter"
                label="Type"
                value={leaveTypeFilter}
                options={leaveTypeOptions}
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
              {filteredLeaves.length} of {leaves.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {isLeavesLoading ? (
        <LoadingState label="Loading employee leave history..." rows={5} />
      ) : isLeavesError ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {leavesError instanceof Error
                ? leavesError.message
                : 'Unable to load leave history.'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetryLeaves}
          >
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
          caption={`Leave history for ${employee.full_name}`}
          emptyState={
            <EmptyState
              icon={<CalendarDays className="size-5" />}
              title={
                leaves.length === 0
                  ? 'No leave history recorded'
                  : 'No matching leave history'
              }
              description={
                leaves.length === 0
                  ? `${employee.full_name} has no leave requests on record.`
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
                ) : isSelf ? (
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
      )}

      {isSelf ? (
        <ApplyLeaveDialog
          open={applyDialogOpen}
          onOpenChange={setApplyDialogOpen}
          employeeName={employee.full_name}
          department={employee.department}
          isSubmittingExternal={createLeaveMutation.isPending}
          onSubmitLeave={handleCreateLeave}
        />
      ) : null}

      <LeaveDecisionDialog
        open={decisionDialogState.open}
        onOpenChange={(open) =>
          setDecisionDialogState((prev) => ({ ...prev, open }))
        }
        decision={decisionDialogState.decision}
        leave={decisionDialogState.leave}
        employeeName={employee.full_name}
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

function SelfEmployeeLeaveHistory({ employee }: { employee: EmployeeRecord }) {
  const query = useMyLeaves(employee.id)
  return (
    <EmployeeLeaveHistoryContent
      employee={employee}
      leaves={query.data ?? []}
      isLeavesLoading={query.isLoading}
      isLeavesError={query.isError}
      leavesError={query.error}
      onRetryLeaves={() => {
        void query.refetch()
      }}
    />
  )
}

function TeamEmployeeLeaveHistory({ employee }: { employee: EmployeeRecord }) {
  const query = useLeaves({ userId: employee.id })
  return (
    <EmployeeLeaveHistoryContent
      employee={employee}
      leaves={query.data ?? []}
      isLeavesLoading={query.isLoading}
      isLeavesError={query.isError}
      leavesError={query.error}
      onRetryLeaves={() => {
        void query.refetch()
      }}
    />
  )
}

export function EmployeeLeaveHistoryPage() {
  const { employeeId } = useParams<{ employeeId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const employeeQuery = useDirectoryEmployee(employeeId)
  const employee = employeeQuery.data

  if (employeeQuery.isLoading) {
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

  if (employeeQuery.isError || !employee) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Employee Leave History"
          description="Unable to load the requested employee record."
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
                Employee record unavailable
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

  if (!canViewEmployeeLeaveDetails(user, employee)) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`${employee.full_name} — Leave History`}
          description={`${employee.department || 'Unassigned'} · ${employee.email}`}
          actions={
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(`/employees/${employee.id}`)}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Back to Profile</span>
            </Button>
          }
        />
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
      </div>
    )
  }

  if (user?.id === employee.id) {
    return <SelfEmployeeLeaveHistory employee={employee} />
  }

  return <TeamEmployeeLeaveHistory employee={employee} />
}
