import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LoadingState } from '@/components/shared/LoadingState'
import { CalendarStatusBadge } from '@/modules/attendance/components/AttendanceStatusBadge'
import {
  CALENDAR_STATUS_LABELS,
  CALENDAR_STATUS_OPTIONS,
  WEEKDAY_HEADERS,
} from '@/modules/attendance/constants/attendance.constants'
import type {
  AttendanceCalendarStatus,
  MonthlyCalendarRecord,
} from '@/modules/attendance/types/attendance.types'
import {
  buildMonthlyAttendanceCalendarGrid,
  formatMinutesAsHoursMinutes,
  formatMonthYearLabel,
  getCalendarStatusBadge,
} from '@/modules/attendance/utils/attendance.utils'
import { cn } from '@/lib/utils'

const CELL_STYLES: Record<AttendanceCalendarStatus, string> = {
  present:
    'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/30',
  late_short_hours:
    'border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/30',
  half_day:
    'border-orange-200 bg-orange-50/70 dark:border-orange-900/50 dark:bg-orange-950/30',
  approved_paid_leave:
    'border-sky-200 bg-sky-50/70 dark:border-sky-900/50 dark:bg-sky-950/30',
  approved_unpaid_leave:
    'border-border bg-secondary/50',
  uninformed_absence:
    'border-destructive/30 bg-destructive/10',
}

export interface AttendanceCalendarProps {
  year: number
  month: number // 1-12
  records: readonly MonthlyCalendarRecord[]
  serverTodayDate?: string | null
  isLoading?: boolean
  isUnavailable?: boolean
  unavailableMessage?: string
  isError?: boolean
  errorMessage?: string | null
  onPrevMonth: () => void
  onNextMonth: () => void
  onRetry?: () => void
}

export function AttendanceCalendar({
  year,
  month,
  records,
  serverTodayDate = null,
  isLoading = false,
  isUnavailable = false,
  unavailableMessage,
  isError = false,
  errorMessage = null,
  onPrevMonth,
  onNextMonth,
  onRetry,
}: AttendanceCalendarProps) {
  const cells = buildMonthlyAttendanceCalendarGrid({
    year,
    month,
    records,
    serverTodayDate,
  })

  const weeks: (typeof cells)[] = []
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7))
  }

  const monthLabel = formatMonthYearLabel(year, month)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{monthLabel}</h3>
          <p className="text-[11px] text-muted-foreground">
            Monday to Saturday working days · Sunday is Weekly Off (Asia/Kolkata)
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Previous</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onNextMonth}
            aria-label="Next month"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      {/* Status Legend */}
      <div
        aria-label="Attendance status legend"
        className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/20 p-2.5 text-[11px]"
      >
        {CALENDAR_STATUS_OPTIONS.map((status) => (
          <CalendarStatusBadge key={status} status={status} />
        ))}
        <span className="inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 font-medium text-muted-foreground">
          Weekly Off (Sun)
        </span>
      </div>

      {isLoading ? (
        <LoadingState label={`Loading attendance calendar for ${monthLabel}...`} rows={5} />
      ) : isUnavailable ? (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          {unavailableMessage ??
            'Monthly attendance calendar records will appear once the backend API is connected.'}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive"
        >
          <span>{errorMessage ?? 'Unable to load monthly attendance calendar.'}</span>
          {onRetry ? (
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div
            role="grid"
            aria-label={`Monthly attendance calendar for ${monthLabel}`}
            className="min-w-[640px] space-y-1.5"
          >
            <div role="row" className="grid grid-cols-7 gap-1.5">
              {WEEKDAY_HEADERS.map((day, idx) => (
                <div
                  key={day}
                  role="columnheader"
                  className={cn(
                    'rounded-md py-1.5 text-center text-[11px] font-semibold uppercase',
                    idx === 6
                      ? 'bg-muted text-muted-foreground'
                      : 'bg-muted/40 text-foreground',
                  )}
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              {weeks.map((week, weekIdx) => (
                <div key={`week-${weekIdx}`} role="row" className="grid grid-cols-7 gap-1.5">
                  {week.map((cell) => {
                    if (cell.kind === 'padding') {
                      return (
                        <div
                          key={cell.key}
                          aria-hidden="true"
                          className="min-h-20 rounded-lg border border-transparent bg-muted/15"
                        />
                      )
                    }

                    const statusLabel = cell.status
                      ? CALENDAR_STATUS_LABELS[cell.status]
                      : cell.kind === 'weekly_off'
                        ? 'Weekly Off'
                        : cell.kind === 'future'
                          ? 'Upcoming'
                          : 'No record'

                    const ariaLabel = `${cell.date}: ${statusLabel}${
                      cell.record?.netWorkedMinutes !== null &&
                      cell.record?.netWorkedMinutes !== undefined
                        ? `, ${formatMinutesAsHoursMinutes(cell.record.netWorkedMinutes)} worked`
                        : ''
                    }`

                    return (
                      <div
                        key={cell.key}
                        role="gridcell"
                        aria-label={ariaLabel}
                        className={cn(
                          'flex min-h-20 flex-col justify-between rounded-lg border p-2 text-xs transition-colors',
                          cell.kind === 'weekly_off' &&
                            'border-dashed border-border bg-muted/60 text-muted-foreground',
                          cell.kind === 'future' &&
                            'border-border/60 bg-background text-muted-foreground/75',
                          cell.kind === 'missing' &&
                            'border-border bg-background text-muted-foreground',
                          cell.status && CELL_STYLES[cell.status],
                          cell.isToday && 'ring-2 ring-primary ring-offset-1',
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={cn(
                              'font-semibold tabular-nums',
                              cell.isToday ? 'text-primary' : 'text-foreground',
                              cell.kind === 'weekly_off' && 'text-muted-foreground',
                            )}
                          >
                            {cell.dayOfMonth}
                          </span>
                          {cell.isToday ? (
                            <span className="rounded bg-primary/10 px-1 py-0.5 text-[9px] font-semibold text-primary uppercase">
                              Today
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1.5 space-y-1">
                          {cell.kind === 'weekly_off' ? (
                            <span className="inline-block text-[10px] font-medium text-muted-foreground">
                              Weekly Off
                            </span>
                          ) : cell.status ? (
                            <>
                              <span
                                className={cn(
                                  'block text-[10px] leading-tight font-semibold',
                                  getCalendarStatusBadge(cell.status).variant === 'destructive'
                                    ? 'text-destructive'
                                    : 'text-foreground',
                                )}
                              >
                                {CALENDAR_STATUS_LABELS[cell.status]}
                              </span>
                              {cell.record?.netWorkedMinutes !== null &&
                              cell.record?.netWorkedMinutes !== undefined &&
                              cell.record.netWorkedMinutes > 0 ? (
                                <span className="block text-[10px] text-muted-foreground tabular-nums">
                                  {formatMinutesAsHoursMinutes(cell.record.netWorkedMinutes)}
                                </span>
                              ) : null}
                            </>
                          ) : cell.kind === 'future' ? (
                            <span className="block text-[10px] text-muted-foreground/70">—</span>
                          ) : (
                            <span className="block text-[10px] text-muted-foreground">
                              No data
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        Calendar statuses reflect backend-provided classifications directly. Future dates and
        missing records are never classified as Uninformed Absence by the client.
      </p>
    </div>
  )
}
