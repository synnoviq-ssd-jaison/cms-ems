import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Calendar,
  Coffee,
  ExternalLink,
  Info,
  LogOut,
  PauseCircle,
  RefreshCw,
  ServerOff,
  ShieldAlert,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { PageHeader } from '@/components/shared/PageHeader'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { StatusFilter } from '@/components/shared/StatusFilter'
import { SummaryCard } from '@/components/shared/SummaryCard'
import { useAuth } from '@/modules/auth'
import {
  AttendanceModuleError,
  LUNCH_SLOT_LABELS,
  type AttendanceBreakType,
  type AttendanceDelayFlag,
  type AttendanceFilterStatus,
  type AttendanceRecord,
} from '@/modules/attendance/types/director-board.types'
import {
  ATTENDANCE_FILTER_OPTIONS,
  buildAttendanceDepartmentOptions,
  computeAttendanceSummary,
  computeLiveNetWorkedMinutes,
  filterAttendanceRecords,
  formatDelayDuration,
  formatIstTimestamp,
  formatWorkedDuration,
  getAttendanceStatusBadgeVariant,
  getAttendanceStatusLabel,
  getDailyStatusBadgeVariant,
  getDailyStatusLabel,
  getDelayFlagBadgeVariant,
  getTodayIstDateString,
} from '@/modules/attendance/utils/director-board.utils'
import {
  canAccessTeamAttendanceBoard,
  resolveTeamAttendanceScope,
} from '@/modules/attendance/utils/attendance.permissions'
import { useTeamAttendance } from '@/modules/attendance/hooks/useDirectorAttendance'
import { cn } from '@/lib/utils'

const BREAK_TYPE_LABELS: Record<AttendanceBreakType, string> = {
  morning_break: 'Morning break',
  lunch_break: 'Lunch break',
  evening_break: 'Evening break',
  authorized_pause: 'Authorized pause',
}

function getVisibleDelayFlags(record: AttendanceRecord): AttendanceDelayFlag[] {
  return record.delay_flags.filter((flag) => {
    // Only display `late_short_hours` once the employee has logged out.
    if (flag.type === 'late_short_hours') {
      return record.backend_current_state === 'logged_out'
    }
    return true
  })
}

function renderBreakOrPauseDetail(record: AttendanceRecord) {
  const pauseReason = record.authorized_pause_reason?.trim() || null
  const activeBreak = record.active_break

  if (!pauseReason && !activeBreak) {
    return <span className="text-xs text-muted-foreground">—</span>
  }

  const timeRange = activeBreak
    ? activeBreak.ended_at
      ? `${formatIstTimestamp(activeBreak.started_at)} – ${formatIstTimestamp(activeBreak.ended_at)}`
      : `Started ${formatIstTimestamp(activeBreak.started_at)}`
    : null

  const durationText =
    activeBreak?.duration_minutes !== null &&
    activeBreak?.duration_minutes !== undefined
      ? ` · ${formatWorkedDuration(activeBreak.duration_minutes)}`
      : ''

  return (
    <div className="max-w-56 min-w-40 space-y-0.5 text-xs">
      {activeBreak ? (
        <p className="truncate font-medium text-foreground">
          {BREAK_TYPE_LABELS[activeBreak.type]}
          {activeBreak.is_over_break ? ' (Over-break)' : ''}
        </p>
      ) : null}
      {timeRange ? (
        <p className="text-muted-foreground tabular-nums">
          {timeRange}
          {durationText}
        </p>
      ) : null}
      {pauseReason ? (
        <p
          className="truncate text-foreground/90"
          title={pauseReason}
        >
          {pauseReason}
        </p>
      ) : activeBreak?.reason ? (
        <p
          className="truncate text-muted-foreground"
          title={activeBreak.reason}
        >
          {activeBreak.reason}
        </p>
      ) : null}
    </div>
  )
}

export function DirectorAttendancePage() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const todayIst = useMemo(() => getTodayIstDateString(), [])

  const [selectedDate, setSelectedDate] = useState<string>(todayIst)
  const [departmentFilter, setDepartmentFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<AttendanceFilterStatus>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [nowMs, setNowMs] = useState(() => Date.now())

  const isAuthorized = isAuthenticated && canAccessTeamAttendanceBoard(user)
  const attendanceScope = useMemo(() => resolveTeamAttendanceScope(user), [user])
  const isDeptScopedLead =
    user?.role === 'dept_lead' && attendanceScope.mode === 'department'
  const isMissingDeptScope =
    user?.role === 'dept_lead' && attendanceScope.mode === 'none'

  // Single scoped query powers KPI summary, department options, and filtered table rows.
  const attendanceQuery = useTeamAttendance(selectedDate)

  const allRecords = useMemo(
    () => attendanceQuery.data?.records ?? [],
    [attendanceQuery.data?.records],
  )

  const summary = useMemo(
    () => computeAttendanceSummary(allRecords),
    [allRecords],
  )

  const departmentOptions = useMemo(() => {
    if (attendanceScope.mode === 'department') {
      return [
        {
          label: attendanceScope.department,
          value: attendanceScope.department,
        },
      ]
    }
    return buildAttendanceDepartmentOptions(allRecords)
  }, [allRecords, attendanceScope])

  const effectiveDepartmentFilter = useMemo(() => {
    if (attendanceScope.mode === 'department') {
      return attendanceScope.department
    }
    if (departmentFilter === 'all') {
      return 'all'
    }
    const stillPresent = departmentOptions.some(
      (option) => option.value === departmentFilter,
    )
    return stillPresent ? departmentFilter : 'all'
  }, [attendanceScope, departmentFilter, departmentOptions])

  const filteredRecords = useMemo(
    () =>
      filterAttendanceRecords(allRecords, {
        department: effectiveDepartmentFilter,
        status: statusFilter,
        search: searchQuery,
      }),
    [allRecords, effectiveDepartmentFilter, statusFilter, searchQuery],
  )

  const hasLiveSessions = useMemo(
    () =>
      allRecords.some(
        (record) =>
          Boolean(record.check_in_at) &&
          !record.check_out_at &&
          record.backend_current_state !== 'logged_out' &&
          record.backend_current_state !== 'not_logged_in',
      ),
    [allRecords],
  )

  useEffect(() => {
    if (!hasLiveSessions) return
    const timer = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [hasLiveSessions])

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    (!isDeptScopedLead && effectiveDepartmentFilter !== 'all') ||
    statusFilter !== 'all'

  const resetFilters = () => {
    setSearchQuery('')
    setDepartmentFilter(
      attendanceScope.mode === 'department' ? attendanceScope.department : 'all',
    )
    setStatusFilter('all')
  }

  const handleDateChange = (nextDate: string) => {
    if (!nextDate) {
      return
    }
    // Prevent selecting future attendance dates.
    if (nextDate > todayIst) {
      setSelectedDate(todayIst)
      return
    }
    setSelectedDate(nextDate)
  }

  const isBackendUnavailable =
    attendanceQuery.isError &&
    attendanceQuery.error instanceof AttendanceModuleError &&
    attendanceQuery.error.code === 'BACKEND_UNAVAILABLE'

  const columns: readonly DataTableColumn<AttendanceRecord>[] = [
    {
      key: 'employee',
      header: 'Employee',
      cell: (record) => (
        <div className="max-w-52 min-w-40 space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="shrink-0 font-mono text-xs text-muted-foreground">
              {record.employee_code}
            </span>
            <p
              className="truncate font-medium text-foreground"
              title={record.employee_name}
            >
              {record.employee_name}
            </p>
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {record.department}
          </p>
        </div>
      ),
    },
    {
      key: 'lunch_slot',
      header: 'Gender Lunch Slot',
      cell: (record) => (
        <span className="text-xs whitespace-nowrap text-foreground tabular-nums">
          {record.lunch_slot ? LUNCH_SLOT_LABELS[record.lunch_slot] : 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Current Status',
      cell: (record) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge
            label={getAttendanceStatusLabel(record.status)}
            variant={getAttendanceStatusBadgeVariant(record.status)}
          />
          {record.daily_status ? (
            <Badge variant={getDailyStatusBadgeVariant(record.daily_status)}>
              {getDailyStatusLabel(record.daily_status)}
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: 'check_in',
      header: 'Check-In Time',
      cell: (record) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <p className="text-xs font-medium text-foreground tabular-nums">
            {formatIstTimestamp(record.check_in_at)}
          </p>
          {record.late_minutes > 0 ? (
            <p className="text-[11px] font-medium text-amber-700 tabular-nums dark:text-amber-300">
              Late {formatDelayDuration(record.late_minutes)}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'break_detail',
      header: 'Current Break / Pause',
      cell: renderBreakOrPauseDetail,
    },
    {
      key: 'worked_hours',
      header: 'Net Worked Hours',
      cell: (record) => {
        const targetMinutes = record.target_work_minutes || 0
        const liveWorkedMinutes = computeLiveNetWorkedMinutes(record, nowMs)
        const progressPercent =
          targetMinutes > 0
            ? Math.min(100, Math.round((liveWorkedMinutes / targetMinutes) * 100))
            : 0

        return (
          <div className="min-w-36 space-y-1.5 whitespace-nowrap">
            <p className="text-xs font-medium text-foreground tabular-nums">
              {formatWorkedDuration(liveWorkedMinutes)}{' '}
              <span className="font-normal text-muted-foreground">
                / {formatWorkedDuration(record.target_work_minutes)}
              </span>
            </p>
            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Shift progress for ${record.employee_name}`}
              className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  record.backend_current_state === 'logged_out' &&
                    record.daily_status === 'late_short_hours'
                    ? 'bg-amber-600 dark:bg-amber-400'
                    : progressPercent >= 100
                      ? 'bg-emerald-600 dark:bg-emerald-400'
                      : 'bg-primary',
                )}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )
      },
    },
    {
      key: 'delay_flags',
      header: 'Delay / Flag',
      cell: (record) => {
        const flags = getVisibleDelayFlags(record)
        if (flags.length === 0) {
          return <span className="text-xs text-muted-foreground">—</span>
        }
        return (
          <div className="flex min-w-32 flex-wrap gap-1.5">
            {flags.map((flag, index) => (
              <Badge
                key={`${flag.type}-${index}`}
                variant={getDelayFlagBadgeVariant(flag)}
                className="tabular-nums"
              >
                {flag.label}
              </Badge>
            ))}
          </div>
        )
      },
    },
    {
      key: 'action',
      header: 'Action',
      className: 'text-right',
      cell: (record) => {
        const isSyntheticDemo =
          Boolean(attendanceQuery.data?.is_demo_data) ||
          record.employee_id.startsWith('demo-')

        if (isSyntheticDemo) {
          return (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled
              aria-label={`Profile link disabled for synthetic demo employee ${record.employee_name}`}
              title="Demo rows do not have matching employee profiles in the directory."
            >
              <ExternalLink aria-hidden="true" className="size-3.5" />
              <span>Attendance</span>
            </Button>
          )
        }

        return (
          <Link
            to={`/employees/${encodeURIComponent(record.employee_id)}?tab=attendance`}
            aria-label={`View attendance profile for ${record.employee_name}`}
            className="inline-flex h-7 items-center gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] font-medium whitespace-nowrap text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <ExternalLink aria-hidden="true" className="size-3.5" />
            <span>Attendance</span>
          </Link>
        )
      },
    },
  ]

  if (isAuthLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Live Team Attendance"
          description="Monitor employee attendance, shift activity, worked hours and operational delays."
        />
        <LoadingState label="Checking access..." rows={4} />
      </div>
    )
  }

  if (!isAuthorized) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Live Team Attendance"
          description="Monitor employee attendance, shift activity, worked hours and operational delays."
        />
        <EmptyState
          icon={<ShieldAlert className="size-5" />}
          title="Access restricted"
          description="Live Team Attendance is restricted to active Directors, System Managers, and Department Leads."
        />
      </div>
    )
  }

  if (isMissingDeptScope) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Live Team Attendance"
          description="Monitor employee attendance, shift activity, worked hours and operational delays."
        />
        <EmptyState
          icon={<ShieldAlert className="size-5" />}
          title="Department assignment required"
          description="Your Department Lead account does not have an assigned department. Attendance records are hidden until your department is configured."
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Team Attendance"
        description="Monitor employee attendance, shift activity, worked hours and operational delays."
        badge={
          attendanceQuery.data?.is_demo_data ? (
            <Badge variant="info">Demo Mode</Badge>
          ) : undefined
        }
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={attendanceQuery.isFetching}
            onClick={() => void attendanceQuery.refetch()}
            aria-label="Refresh attendance data"
          >
            <RefreshCw
              aria-hidden="true"
              className={cn('size-3.5', attendanceQuery.isFetching && 'animate-spin')}
            />
            <span>{attendanceQuery.isFetching ? 'Refreshing...' : 'Refresh'}</span>
          </Button>
        }
      />

      {attendanceQuery.data?.is_demo_data ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200"
        >
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              Demonstration data — Live attendance backend integration pending.
            </p>
            <p className="text-sky-800/90 dark:text-sky-200/80">
              Showing fictional records for local development review only. Historical dates without demo records return empty results.
            </p>
          </div>
        </div>
      ) : null}

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search by employee name or code..."
              ariaLabel="Search attendance by employee name or code"
              className="sm:max-w-xs"
            />
            <div className="flex items-center gap-2">
              <label
                htmlFor="attendance-date-filter"
                className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-muted-foreground"
              >
                <Calendar aria-hidden="true" className="size-3.5" />
                <span>Date (IST)</span>
              </label>
              <Input
                id="attendance-date-filter"
                type="date"
                value={selectedDate}
                max={todayIst}
                onChange={(event) => handleDateChange(event.target.value)}
                aria-label="Attendance date in IST"
                className="h-9 w-auto min-w-40 text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isDeptScopedLead && attendanceScope.mode === 'department' ? (
              <Badge variant="outline" className="h-9 px-3 text-xs">
                Department: {attendanceScope.department}
              </Badge>
            ) : (
              <StatusFilter
                id="attendance-department-filter"
                label="Department"
                value={effectiveDepartmentFilter}
                options={departmentOptions}
                onChange={setDepartmentFilter}
              />
            )}
            <StatusFilter
              id="attendance-status-filter"
              label="Status"
              value={statusFilter}
              options={ATTENDANCE_FILTER_OPTIONS}
              onChange={setStatusFilter}
            />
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
        </CardContent>
      </Card>

      {isBackendUnavailable ? (
        <EmptyState
          icon={<ServerOff className="size-5" />}
          title="Attendance data unavailable"
          description={
            attendanceQuery.error instanceof Error
              ? attendanceQuery.error.message
              : 'Live attendance backend integration is pending. Demonstration data is disabled outside development.'
          }
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={attendanceQuery.isFetching}
              onClick={() => void attendanceQuery.refetch()}
            >
              <RefreshCw aria-hidden="true" className="size-3.5" />
              <span>Retry</span>
            </Button>
          }
        />
      ) : attendanceQuery.isError ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {attendanceQuery.error instanceof Error
                ? attendanceQuery.error.message
                : 'Unable to load attendance data.'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={attendanceQuery.isFetching}
            onClick={() => void attendanceQuery.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      ) : (
        <>
          <section aria-label="Attendance summary KPIs" className="space-y-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <SummaryCard
                title="Total Active / Working"
                value={attendanceQuery.isLoading ? '...' : summary.total_active}
                subtitle="Employees currently working"
                tone="success"
                icon={<UserCheck className="size-5" />}
              />
              <SummaryCard
                title="Currently On Break / Lunch"
                value={attendanceQuery.isLoading ? '...' : summary.currently_on_break}
                subtitle="Morning, lunch, or evening break"
                tone="warning"
                icon={<Coffee className="size-5" />}
              />
              <SummaryCard
                title="Authorized Pause"
                value={attendanceQuery.isLoading ? '...' : summary.authorized_pause}
                subtitle="Approved operational pauses"
                tone="info"
                icon={<PauseCircle className="size-5" />}
              />
              <SummaryCard
                title="Late / Over-Break Flagged"
                value={
                  attendanceQuery.isLoading
                    ? '...'
                    : summary.late_or_over_break_flagged
                }
                subtitle="May overlap with active, break, or other categories"
                tone="warning"
                icon={<AlertTriangle className="size-5" />}
              />
              <SummaryCard
                title="Not Logged In"
                value={attendanceQuery.isLoading ? '...' : summary.not_logged_in}
                subtitle={
                  attendanceQuery.isLoading
                    ? 'Awaiting check-in status'
                    : summary.approved_leave_count > 0 ||
                        summary.uninformed_absence_count > 0
                      ? `${summary.approved_leave_count} approved leave · ${summary.uninformed_absence_count} uninformed absence`
                      : 'No check-in recorded yet'
                }
                tone="default"
                icon={<UserX className="size-5" />}
              />
              <SummaryCard
                title="Logged Out"
                value={attendanceQuery.isLoading ? '...' : summary.logged_out}
                subtitle="Shift ended (see daily status badge)"
                tone="default"
                icon={<LogOut className="size-5" />}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {isDeptScopedLead && attendanceScope.mode === 'department'
                ? `Summary counts reflect your UI-scoped department (${attendanceScope.department}) for ${selectedDate} (IST), independent of search or status filters. Delay flags may overlap with other attendance categories. Backend department-level RLS enforcement is pending.`
                : `Summary counts reflect the full authorized dataset for ${selectedDate} (IST), independent of search or status filters. Delay flags may overlap with other attendance categories.`}
            </p>
          </section>

          <section aria-label="Employee attendance table" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <Activity aria-hidden="true" className="size-3.5" />
                <span className="tabular-nums">
                  {attendanceQuery.isLoading
                    ? 'Loading records...'
                    : `${filteredRecords.length} of ${allRecords.length} shown`}
                </span>
                {attendanceQuery.isFetching && !attendanceQuery.isLoading ? (
                  <span className="text-foreground/70">Updating...</span>
                ) : null}
              </div>
              <span className="tabular-nums">Target shift: 8h 10m (490m)</span>
            </div>

            {attendanceQuery.isLoading ? (
              <LoadingState label="Loading live team attendance..." rows={6} />
            ) : allRecords.length === 0 ? (
              <EmptyState
                icon={<Users className="size-5" />}
                title="No attendance records for selected date"
                description={`No attendance entries were found for ${selectedDate} (IST).`}
                action={
                  selectedDate !== todayIst ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedDate(todayIst)}
                    >
                      Return to today (IST)
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <DataTable
                data={filteredRecords}
                columns={columns}
                getRowKey={(record) =>
                  record.session_id ?? `${record.employee_id}-${record.attendance_date_ist}`
                }
                caption={`Team attendance for ${selectedDate} (IST)`}
                emptyState={
                  <EmptyState
                    icon={<Users className="size-5" />}
                    title="No matching employees"
                    description="No attendance records match your current search, department, or status filters."
                    action={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={resetFilters}
                      >
                        Reset filters
                      </Button>
                    }
                  />
                }
              />
            )}
          </section>
        </>
      )}
    </div>
  )
}
