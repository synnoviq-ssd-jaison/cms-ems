import { useMemo, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  Clock,
  Info,
  RefreshCw,
  ServerOff,
  ShieldAlert,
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
import { Input } from '@/components/ui/input'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useAuth } from '@/modules/auth'
import { useEmployeeAttendance } from '@/modules/attendance/hooks/useDirectorAttendance'
import {
  AttendanceModuleError,
  LUNCH_SLOT_LABELS,
  TARGET_WORK_DURATION_MINUTES,
  type AttendanceBreakType,
  type AttendanceDelayFlag,
  type AttendanceRecord,
} from '@/modules/attendance/types/director-board.types'
import { canViewEmployeeAttendance } from '@/modules/attendance/utils/attendance.permissions'
import {
  formatIstTimestamp,
  formatWorkedDuration,
  getAttendanceStatusBadgeVariant,
  getAttendanceStatusLabel,
  getDailyStatusBadgeVariant,
  getDailyStatusLabel,
  getDelayFlagBadgeVariant,
  getTodayIstDateString,
  isValidIstDateString,
} from '@/modules/attendance/utils/director-board.utils'
import { cn } from '@/lib/utils'

const BREAK_TYPE_LABELS: Record<AttendanceBreakType, string> = {
  morning_break: 'Morning break',
  lunch_break: 'Lunch break',
  evening_break: 'Evening break',
  authorized_pause: 'Authorized pause',
}

export interface EmployeeAttendanceSectionProps {
  employee: {
    id: string
    full_name: string
    department: string
    employee_code?: string | null
  }
}

function getVisibleDelayFlags(record: AttendanceRecord): AttendanceDelayFlag[] {
  return record.delay_flags.filter((flag) => {
    if (flag.type === 'late_short_hours') {
      return record.backend_current_state === 'logged_out'
    }
    return true
  })
}

export function EmployeeAttendanceSection({
  employee,
}: EmployeeAttendanceSectionProps) {
  const { user, isAuthenticated } = useAuth()
  const todayIst = useMemo(() => getTodayIstDateString(), [])

  const [fromDate, setFromDate] = useState<string>(todayIst)
  const [toDate, setToDate] = useState<string>(todayIst)

  const authorized = isAuthenticated && canViewEmployeeAttendance(user, employee)

  const dateValidationError = useMemo(() => {
    if (!fromDate || !toDate) {
      return 'Please select both From Date and To Date.'
    }
    if (!isValidIstDateString(fromDate) || !isValidIstDateString(toDate)) {
      return 'Dates must be valid IST calendar dates (YYYY-MM-DD).'
    }
    if (fromDate > todayIst || toDate > todayIst) {
      return 'Future attendance dates are not supported.'
    }
    if (fromDate > toDate) {
      return 'From Date must be on or before To Date.'
    }
    return null
  }, [fromDate, toDate, todayIst])

  const attendanceQuery = useEmployeeAttendance(employee, {
    startDate: fromDate,
    endDate: toDate,
    enabled: authorized && !dateValidationError,
  })

  const records = useMemo(() => {
    const list = attendanceQuery.data?.records ?? []
    return [...list].sort((a, b) =>
      b.attendance_date_ist.localeCompare(a.attendance_date_ist),
    )
  }, [attendanceQuery.data?.records])

  const latestRecord = records[0] ?? null

  const isBackendUnavailable =
    attendanceQuery.isError &&
    attendanceQuery.error instanceof AttendanceModuleError &&
    attendanceQuery.error.code === 'BACKEND_UNAVAILABLE'

  const historyColumns: readonly DataTableColumn<AttendanceRecord>[] = [
    {
      key: 'work_date',
      header: 'Work Date',
      cell: (record) => (
        <span className="text-xs font-medium whitespace-nowrap text-foreground tabular-nums">
          {record.attendance_date_ist}
        </span>
      ),
    },
    {
      key: 'check_in',
      header: 'Check-In (IST)',
      cell: (record) => (
        <span className="text-xs whitespace-nowrap text-foreground tabular-nums">
          {formatIstTimestamp(record.check_in_at)}
        </span>
      ),
    },
    {
      key: 'check_out',
      header: 'Check-Out (IST)',
      cell: (record) => (
        <span className="text-xs whitespace-nowrap text-foreground tabular-nums">
          {formatIstTimestamp(record.check_out_at)}
        </span>
      ),
    },
    {
      key: 'net_worked',
      header: 'Net Worked',
      cell: (record) => (
        <span className="text-xs font-medium whitespace-nowrap text-foreground tabular-nums">
          {formatWorkedDuration(record.net_worked_minutes)}{' '}
          <span className="font-normal text-muted-foreground">
            / {formatWorkedDuration(record.target_work_minutes)}
          </span>
        </span>
      ),
    },
    {
      key: 'daily_status',
      header: 'Daily Status',
      cell: (record) =>
        record.daily_status ? (
          <Badge variant={getDailyStatusBadgeVariant(record.daily_status)}>
            {getDailyStatusLabel(record.daily_status)}
          </Badge>
        ) : (
          <StatusBadge
            label={getAttendanceStatusLabel(record.status)}
            variant={getAttendanceStatusBadgeVariant(record.status)}
          />
        ),
    },
    {
      key: 'delay_flags',
      header: 'Delay Flags',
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
  ]

  if (!authorized) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-5" />}
        title="Attendance access restricted"
        description="You are not authorized to view attendance records for this employee."
      />
    )
  }

  return (
    <div className="space-y-6">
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
              Historical attendance records are not fabricated. Only today&apos;s fictional demo records exist in development mode.
            </p>
          </div>
        </div>
      ) : null}

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="space-y-1">
              <label
                htmlFor="employee-attendance-from-date"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <Calendar aria-hidden="true" className="size-3.5" />
                <span>From Date (IST)</span>
              </label>
              <Input
                id="employee-attendance-from-date"
                type="date"
                value={fromDate}
                max={todayIst}
                onChange={(event) => setFromDate(event.target.value)}
                aria-invalid={Boolean(dateValidationError)}
                className="h-9 w-auto min-w-40 text-xs tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="employee-attendance-to-date"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <Calendar aria-hidden="true" className="size-3.5" />
                <span>To Date (IST)</span>
              </label>
              <Input
                id="employee-attendance-to-date"
                type="date"
                value={toDate}
                max={todayIst}
                onChange={(event) => setToDate(event.target.value)}
                aria-invalid={Boolean(dateValidationError)}
                className="h-9 w-auto min-w-40 text-xs tabular-nums"
              />
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={attendanceQuery.isFetching || Boolean(dateValidationError)}
            onClick={() => void attendanceQuery.refetch()}
            aria-label="Refresh employee attendance"
          >
            <RefreshCw
              aria-hidden="true"
              className={cn('size-3.5', attendanceQuery.isFetching && 'animate-spin')}
            />
            <span>{attendanceQuery.isFetching ? 'Refreshing...' : 'Refresh'}</span>
          </Button>
        </CardContent>
      </Card>

      {dateValidationError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          <span>{dateValidationError}</span>
        </div>
      ) : isBackendUnavailable ? (
        <EmptyState
          icon={<ServerOff className="size-5" />}
          title="Attendance data unavailable"
          description={
            attendanceQuery.error instanceof Error
              ? attendanceQuery.error.message
              : 'Live attendance history backend is not yet connected.'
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
                : 'Unable to load employee attendance.'}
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
      ) : attendanceQuery.isLoading ? (
        <LoadingState label="Loading employee attendance..." rows={4} />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock aria-hidden="true" className="size-4 text-muted-foreground" />
                <span>Attendance Overview</span>
              </CardTitle>
              <CardDescription>
                {latestRecord
                  ? `Read-only summary for ${latestRecord.attendance_date_ist} (IST)`
                  : `Read-only attendance summary (${fromDate} to ${toDate}, IST)`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {latestRecord ? (
                <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-border p-3">
                    <dt className="text-muted-foreground">Employee</dt>
                    <dd className="mt-1 space-y-0.5">
                      <p className="font-medium text-foreground">
                        {latestRecord.employee_name}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {latestRecord.employee_code}
                      </p>
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <dt className="text-muted-foreground">Department</dt>
                    <dd className="mt-1 font-medium text-foreground">
                      {latestRecord.department || 'Unassigned'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <dt className="text-muted-foreground">Attendance Date (IST)</dt>
                    <dd className="mt-1 font-medium text-foreground tabular-nums">
                      {latestRecord.attendance_date_ist}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <dt className="text-muted-foreground">Assigned Lunch Slot</dt>
                    <dd className="mt-1 font-medium text-foreground tabular-nums">
                      {latestRecord.lunch_slot
                        ? LUNCH_SLOT_LABELS[latestRecord.lunch_slot]
                        : 'Unassigned'}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <dt className="text-muted-foreground">Current Status</dt>
                    <dd className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        label={getAttendanceStatusLabel(latestRecord.status)}
                        variant={getAttendanceStatusBadgeVariant(latestRecord.status)}
                      />
                      {latestRecord.daily_status ? (
                        <Badge
                          variant={getDailyStatusBadgeVariant(latestRecord.daily_status)}
                        >
                          {getDailyStatusLabel(latestRecord.daily_status)}
                        </Badge>
                      ) : null}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <dt className="text-muted-foreground">Check-In / Check-Out (IST)</dt>
                    <dd className="mt-1 font-medium text-foreground tabular-nums">
                      {formatIstTimestamp(latestRecord.check_in_at)} –{' '}
                      {formatIstTimestamp(latestRecord.check_out_at)}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <dt className="text-muted-foreground">Net Worked Hours</dt>
                    <dd className="mt-1 font-medium text-foreground tabular-nums">
                      {formatWorkedDuration(latestRecord.net_worked_minutes)}{' '}
                      <span className="font-normal text-muted-foreground">
                        / {formatWorkedDuration(latestRecord.target_work_minutes)} target
                      </span>
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <dt className="text-muted-foreground">Current Break / Pause</dt>
                    <dd className="mt-1 space-y-0.5 text-foreground">
                      {latestRecord.active_break ? (
                        <>
                          <p className="font-medium">
                            {BREAK_TYPE_LABELS[latestRecord.active_break.type]}
                            {latestRecord.active_break.is_over_break
                              ? ' (Over-break)'
                              : ''}
                          </p>
                          <p className="text-muted-foreground tabular-nums">
                            Started {formatIstTimestamp(latestRecord.active_break.started_at)}
                            {latestRecord.active_break.duration_minutes !== null
                              ? ` · ${formatWorkedDuration(latestRecord.active_break.duration_minutes)}`
                              : ''}
                          </p>
                          {latestRecord.authorized_pause_reason ? (
                            <p
                              className="truncate text-foreground/90"
                              title={latestRecord.authorized_pause_reason}
                            >
                              {latestRecord.authorized_pause_reason}
                            </p>
                          ) : null}
                        </>
                      ) : latestRecord.authorized_pause_reason ? (
                        <p
                          className="truncate font-medium"
                          title={latestRecord.authorized_pause_reason}
                        >
                          {latestRecord.authorized_pause_reason}
                        </p>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-border p-3 sm:col-span-2 lg:col-span-4">
                    <dt className="text-muted-foreground">Delay / Flag Details</dt>
                    <dd className="mt-1.5">
                      {getVisibleDelayFlags(latestRecord).length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {getVisibleDelayFlags(latestRecord).map((flag, index) => (
                            <Badge
                              key={`${flag.type}-${index}`}
                              variant={getDelayFlagBadgeVariant(flag)}
                              className="tabular-nums"
                            >
                              {flag.label}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">No delay flags reported.</span>
                      )}
                    </dd>
                  </div>
                </dl>
              ) : (
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Employee</p>
                    <p className="mt-1 font-medium text-foreground">
                      {employee.full_name}
                    </p>
                    {employee.employee_code ? (
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {employee.employee_code}
                      </p>
                    ) : null}
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Department</p>
                    <p className="mt-1 font-medium text-foreground">
                      {employee.department || 'Unassigned'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Daily Target</p>
                    <p className="mt-1 font-medium text-foreground tabular-nums">
                      {formatWorkedDuration(TARGET_WORK_DURATION_MINUTES)} (490m)
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle>Attendance History</CardTitle>
                <CardDescription>
                  Read-only attendance records for {fromDate} to {toDate} (IST)
                </CardDescription>
              </div>
              <Badge variant="outline" className="tabular-nums">
                {records.length} {records.length === 1 ? 'record' : 'records'}
              </Badge>
            </CardHeader>
            <CardContent>
              <DataTable
                data={records}
                columns={historyColumns}
                getRowKey={(record) =>
                  record.session_id ?? `${record.employee_id}-${record.attendance_date_ist}`
                }
                caption={`Attendance history for ${employee.full_name}`}
                emptyState={
                  <EmptyState
                    icon={<Clock className="size-5" />}
                    title="No attendance records found"
                    description={
                      attendanceQuery.data?.is_demo_data
                        ? `No attendance records matched ${fromDate} to ${toDate} (IST) in demo mode. Real historical records require backend integration.`
                        : `No attendance records were found for ${fromDate} to ${toDate} (IST).`
                    }
                  />
                }
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
