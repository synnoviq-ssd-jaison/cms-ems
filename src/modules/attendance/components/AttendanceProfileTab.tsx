import { useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Info,
  Lock,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Utensils,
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
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { SummaryCard } from '@/components/shared/SummaryCard'
import { AttendanceCalendar } from '@/modules/attendance/components/AttendanceCalendar'
import { ShiftStateBadge } from '@/modules/attendance/components/AttendanceStatusBadge'
import { AttendanceTimeline } from '@/modules/attendance/components/AttendanceTimeline'
import { OFFICIAL_ATTENDANCE_SCHEDULE } from '@/modules/attendance/constants/attendance.constants'
import {
  useEmployeeAttendanceSnapshot,
  useEmployeeMonthlyCalendar,
} from '@/modules/attendance/hooks/useAttendance'
import { PENDING_ATTENDANCE_BACKEND_MESSAGE } from '@/modules/attendance/services/attendance.adapter'
import {
  formatGenderCategoryLabel,
  formatKolkataDateLabel,
  formatKolkataTime,
  formatMinutesAsHoursMinutes,
  getKolkataDateFromServerIso,
  getLunchBreakSlotForGender,
  getNextMonth,
  getPreviousMonth,
} from '@/modules/attendance/utils/attendance.utils'
import { useAuth } from '@/modules/auth'
import { getKolkataTodayString } from '@/modules/reports/utils/reports.utils'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

function getInitialYearMonth(): { year: number; month: number } {
  const todayStr = getKolkataTodayString()
  const [y, m] = todayStr.split('-').map(Number)
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) && m >= 1 && m <= 12 ? m : 1,
  }
}

export interface AttendanceProfileTabProps {
  employee: EmployeeRecord
}

export function AttendanceProfileTab({ employee }: AttendanceProfileTabProps) {
  const { user } = useAuth()
  const initialMonth = getInitialYearMonth()
  const [calendarPeriod, setCalendarPeriod] = useState(initialMonth)

  const snapshotQuery = useEmployeeAttendanceSnapshot(employee)
  const calendarQuery = useEmployeeMonthlyCalendar(
    employee,
    calendarPeriod.year,
    calendarPeriod.month,
    { enabled: snapshotQuery.canView },
  )

  const snapshot = snapshotQuery.data
  const isSelf = user?.id === employee.id
  const effectiveGender = snapshot
    ? snapshot.session.genderCategory
    : (employee.gender_category ?? null)
  const lunchSlot = getLunchBreakSlotForGender(effectiveGender)

  const serverTodayDate =
    getKolkataDateFromServerIso(calendarQuery.data?.serverTime.serverTimestampIso) ??
    getKolkataDateFromServerIso(snapshot?.serverTime.serverTimestampIso) ??
    null

  if (!snapshotQuery.canView) {
    return (
      <Card>
        <CardContent className="py-8">
          <EmptyState
            icon={<Lock className="size-5" />}
            title="Attendance records restricted"
            description="Attendance history and compliance records are visible only to the employee and authorized department leads, system managers, or directors."
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6" data-testid="employee-attendance-tab">
      {/* Live Status & Schedule Card */}
      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock aria-hidden="true" className="size-4 text-muted-foreground" />
                <span>Live Status</span>
              </CardTitle>
              {snapshot ? (
                <ShiftStateBadge state={snapshot.session.shiftState} />
              ) : null}
              {snapshot?.session.isLateLogin ? (
                <Badge variant="warning">
                  Late Login (+{formatMinutesAsHoursMinutes(snapshot.session.lateByMinutes)})
                </Badge>
              ) : null}
            </div>
            <CardDescription>
              {snapshot
                ? `Business date: ${formatKolkataDateLabel(snapshot.session.businessDate)} (Asia/Kolkata)`
                : isSelf
                  ? 'Your current shift state and daily attendance summary'
                  : `Attendance overview for ${employee.full_name}`}
            </CardDescription>
          </div>

          {snapshotQuery.isBackendConfigured ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={snapshotQuery.isFetching}
              onClick={() => void snapshotQuery.refetch()}
            >
              <RefreshCw
                aria-hidden="true"
                className={snapshotQuery.isFetching ? 'size-3.5 animate-spin' : 'size-3.5'}
              />
              <span>Refresh</span>
            </Button>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Gender-specific lunch slot info */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
            <div className="flex items-center gap-2">
              <Utensils aria-hidden="true" className="size-3.5 text-muted-foreground" />
              <span className="font-medium text-foreground">Gender Category:</span>
              <span className="text-muted-foreground">
                {formatGenderCategoryLabel(effectiveGender)}
              </span>
            </div>
            <div className="text-muted-foreground">
              <span className="font-medium text-foreground">Lunch Slot: </span>
              {lunchSlot ? (
                <span>{lunchSlot.label}</span>
              ) : (
                <span className="text-amber-700 dark:text-amber-300">
                  Not configured (gender category required)
                </span>
              )}
            </div>
          </div>

          {snapshotQuery.isUnavailable ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">Attendance Backend Not Connected</p>
                <p className="leading-relaxed">{PENDING_ATTENDANCE_BACKEND_MESSAGE}</p>
              </div>
            </div>
          ) : snapshotQuery.isLoading ? (
            <LoadingState label="Loading live attendance status..." rows={3} />
          ) : snapshotQuery.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive"
            >
              <span>
                {snapshotQuery.error instanceof Error
                  ? snapshotQuery.error.message
                  : 'Unable to load attendance snapshot.'}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void snapshotQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : snapshot ? (
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Check-In Time (IST)</dt>
                <dd className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                  {formatKolkataTime(snapshot.session.checkInAt)}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Expected / Actual Check-Out</dt>
                <dd className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                  {snapshot.session.checkOutAt
                    ? formatKolkataTime(snapshot.session.checkOutAt)
                    : formatKolkataTime(snapshot.session.expectedCheckOutAt)}
                </dd>
              </div>
              <div className="rounded-lg border border-border p-3">
                <dt className="text-muted-foreground">Total Break Time</dt>
                <dd className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                  {formatMinutesAsHoursMinutes(snapshot.summary.totalBreakMinutes)}
                </dd>
              </div>
            </dl>
          ) : null}
        </CardContent>
      </Card>

      {/* Hours Summary Cards */}
      <section aria-label="Attendance hours summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Net Worked Hours"
            value={
              snapshot
                ? formatMinutesAsHoursMinutes(snapshot.summary.netWorkedMinutes)
                : '—'
            }
            subtitle="Server-confirmed net duration"
            tone="info"
            icon={<Clock className="size-5" />}
          />
          <SummaryCard
            title="Missed / Deficit Hours"
            value={
              snapshot
                ? formatMinutesAsHoursMinutes(snapshot.summary.deficitMinutes)
                : '—'
            }
            subtitle="Below daily target"
            tone={snapshot && snapshot.summary.deficitMinutes > 0 ? 'warning' : 'default'}
            icon={<TrendingDown className="size-5" />}
          />
          <SummaryCard
            title="Excess Hours"
            value={
              snapshot
                ? formatMinutesAsHoursMinutes(snapshot.summary.excessMinutes)
                : '—'
            }
            subtitle="Above daily target"
            tone={snapshot && snapshot.summary.excessMinutes > 0 ? 'success' : 'default'}
            icon={<TrendingUp className="size-5" />}
          />
          <SummaryCard
            title="Standard Target"
            value={formatMinutesAsHoursMinutes(
              snapshot?.summary.targetMinutes ??
                OFFICIAL_ATTENDANCE_SCHEDULE.standardDailyTargetMinutes,
            )}
            subtitle={`Weekly: ${formatMinutesAsHoursMinutes(OFFICIAL_ATTENDANCE_SCHEDULE.standardWeeklyTargetMinutes)}`}
            icon={<CalendarDays className="size-5" />}
          />
        </div>
      </section>

      {/* Compliance Counters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>Compliance Counters</span>
          </CardTitle>
          <CardDescription>
            Server-provided weekly and monthly late login and over-break / delay counts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border p-4">
              <p className="text-xs font-semibold text-foreground uppercase">Weekly</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {snapshot
                  ? `${snapshot.compliance.weekly.rangeStart} to ${snapshot.compliance.weekly.rangeEnd}`
                  : 'Current Mon–Sat workweek'}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-md bg-muted/40 p-2.5">
                  <dt className="text-muted-foreground">Late Login Count</dt>
                  <dd className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                    {snapshot ? snapshot.compliance.weekly.lateLoginCount : '—'}
                  </dd>
                </div>
                <div className="rounded-md bg-muted/40 p-2.5">
                  <dt className="text-muted-foreground">Over-Break / Delay</dt>
                  <dd className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                    {snapshot ? snapshot.compliance.weekly.overBreakCount : '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-border p-4">
              <p className="text-xs font-semibold text-foreground uppercase">Monthly</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {snapshot
                  ? `Month ${snapshot.compliance.monthly.month}/${snapshot.compliance.monthly.year}`
                  : 'Current calendar month'}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-md bg-muted/40 p-2.5">
                  <dt className="text-muted-foreground">Late Login Count</dt>
                  <dd className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                    {snapshot ? snapshot.compliance.monthly.lateLoginCount : '—'}
                  </dd>
                </div>
                <div className="rounded-md bg-muted/40 p-2.5">
                  <dt className="text-muted-foreground">Over-Break / Delay</dt>
                  <dd className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                    {snapshot ? snapshot.compliance.monthly.overBreakCount : '—'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Daily Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daily Timeline</CardTitle>
          <CardDescription>
            Chronological server-provided shift, break, and pause events (Asia/Kolkata IST)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {snapshotQuery.isUnavailable ? (
            <EmptyState
              title="Timeline unavailable"
              description="Daily login, break, pause, resume, and logout events will appear once the attendance backend API is connected."
            />
          ) : snapshotQuery.isLoading ? (
            <LoadingState label="Loading daily timeline..." rows={4} />
          ) : snapshotQuery.isError ? (
            <p className="text-xs text-destructive">
              Unable to load daily timeline events.
            </p>
          ) : (
            <AttendanceTimeline events={snapshot?.events ?? []} />
          )}
        </CardContent>
      </Card>

      {/* Monthly Attendance Calendar */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>Monthly Attendance Calendar</span>
          </CardTitle>
          <CardDescription>
            Daily backend-classified attendance records across Monday–Saturday working days
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AttendanceCalendar
            year={calendarPeriod.year}
            month={calendarPeriod.month}
            records={calendarQuery.data?.records ?? []}
            serverTodayDate={serverTodayDate}
            isLoading={calendarQuery.isLoading}
            isUnavailable={calendarQuery.isUnavailable}
            unavailableMessage={PENDING_ATTENDANCE_BACKEND_MESSAGE}
            isError={calendarQuery.isError}
            errorMessage={
              calendarQuery.error instanceof Error
                ? calendarQuery.error.message
                : null
            }
            onPrevMonth={() =>
              setCalendarPeriod((prev) => getPreviousMonth(prev.year, prev.month))
            }
            onNextMonth={() =>
              setCalendarPeriod((prev) => getNextMonth(prev.year, prev.month))
            }
            onRetry={() => void calendarQuery.refetch()}
          />
        </CardContent>
      </Card>
    </div>
  )
}
