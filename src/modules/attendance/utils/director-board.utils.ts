import type { BadgeVariant } from '@/components/ui/badge'
import type { FilterOption } from '@/components/shared/StatusFilter'
import { getKolkataTodayString } from '@/modules/reports/utils/reports.utils'
import type {
  AttendanceDelayFlag,
  AttendanceFilterStatus,
  AttendanceFilters,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceSummary,
  BackendDailyStatus,
} from '@/modules/attendance/types/director-board.types'

/**
 * Pure frontend display and filtering helpers for attendance data.
 *
 * Authoritative shift-violation detection, absence classification, lunch-slot
 * allocation, break enforcement, and payroll rules belong strictly to the backend.
 */

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  active: 'Active / Working',
  morning_break: 'Morning Break',
  lunch_break: 'Lunch Break',
  evening_break: 'Evening Break',
  on_break_unspecified: 'On Break',
  authorized_pause: 'Authorized Pause',
  logged_out: 'Logged Out',
  not_logged_in: 'Not Logged In',
}

const ATTENDANCE_STATUS_BADGE_VARIANTS: Record<AttendanceStatus, BadgeVariant> = {
  active: 'success',
  morning_break: 'warning',
  lunch_break: 'warning',
  evening_break: 'warning',
  on_break_unspecified: 'warning',
  authorized_pause: 'info',
  logged_out: 'secondary',
  not_logged_in: 'muted',
}

export const DAILY_STATUS_LABELS: Record<BackendDailyStatus, string> = {
  present: 'Present',
  late_short_hours: 'Late / Short Hours',
  half_day: 'Half Day',
  approved_paid_leave: 'Approved Paid Leave',
  approved_unpaid_leave: 'Approved Unpaid Leave',
  uninformed_absence: 'Uninformed Absence',
}

const DAILY_STATUS_BADGE_VARIANTS: Record<BackendDailyStatus, BadgeVariant> = {
  present: 'success',
  late_short_hours: 'warning',
  half_day: 'warning',
  approved_paid_leave: 'info',
  approved_unpaid_leave: 'info',
  uninformed_absence: 'destructive',
}

export const ATTENDANCE_FILTER_OPTIONS: readonly FilterOption<AttendanceFilterStatus>[] = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'On Break', value: 'on_break' },
  { label: 'Paused', value: 'paused' },
  { label: 'Late', value: 'late' },
  { label: 'Absent (Uninformed)', value: 'absent' },
  { label: 'Logged Out', value: 'logged_out' },
]

export function getTodayIstDateString(now: Date = new Date()): string {
  return getKolkataTodayString(now)
}

export function isValidIstDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) {
    return false
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const check = new Date(Date.UTC(year, month - 1, day))
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  )
}

export function getAttendanceStatusLabel(status: AttendanceStatus): string {
  return ATTENDANCE_STATUS_LABELS[status]
}

export function getAttendanceStatusBadgeVariant(
  status: AttendanceStatus,
): BadgeVariant {
  return ATTENDANCE_STATUS_BADGE_VARIANTS[status]
}

export function getDailyStatusLabel(status: BackendDailyStatus): string {
  return DAILY_STATUS_LABELS[status]
}

export function getDailyStatusBadgeVariant(
  status: BackendDailyStatus,
): BadgeVariant {
  return DAILY_STATUS_BADGE_VARIANTS[status]
}

export function getDelayFlagBadgeVariant(
  flag: Pick<AttendanceDelayFlag, 'type'>,
): BadgeVariant {
  if (flag.type === 'late_short_hours') {
    return 'warning'
  }
  return 'warning'
}

export function formatWorkedDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) {
    return '—'
  }
  const total = Math.max(0, Math.round(minutes))
  const hours = Math.floor(total / 60)
  const remainingMinutes = total % 60
  if (hours === 0) {
    return `${remainingMinutes}m`
  }
  return `${hours}h ${remainingMinutes}m`
}

export function formatDelayDuration(minutes: number | null | undefined): string {
  if (
    minutes === null ||
    minutes === undefined ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    return '—'
  }
  const total = Math.round(minutes)
  const hours = Math.floor(total / 60)
  const remainingMinutes = total % 60
  if (hours === 0) {
    return `+${remainingMinutes}m`
  }
  return `+${hours}h ${remainingMinutes}m`
}

export function formatIstTimestamp(
  isoTimestamp: string | null | undefined,
): string {
  if (!isoTimestamp) {
    return '—'
  }
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(parsed)
}

export function isBreakStatus(status: AttendanceStatus): boolean {
  return (
    status === 'morning_break' ||
    status === 'lunch_break' ||
    status === 'evening_break' ||
    status === 'on_break_unspecified'
  )
}

export function isApprovedLeave(record: AttendanceRecord): boolean {
  return (
    record.daily_status === 'approved_paid_leave' ||
    record.daily_status === 'approved_unpaid_leave'
  )
}

export function isUninformedAbsence(record: AttendanceRecord): boolean {
  return record.daily_status === 'uninformed_absence'
}

/**
 * Returns true when the backend record carries a late-login or over-break flag.
 * Intentionally independent of current `status`, so active or on-break employees
 * can also appear in the Late / Over-Break Flagged KPI and filter.
 */
export function isLateOrOverBreakFlagged(record: AttendanceRecord): boolean {
  return (
    record.late_minutes > 0 ||
    record.over_break_minutes > 0 ||
    record.delay_flags.some(
      (flag) => flag.type === 'late_login' || flag.type === 'over_break',
    )
  )
}

/**
 * Returns true only when the shift is logged out AND the backend explicitly
 * confirms `is_short_hours === true`. Under the current contract `is_short_hours`
 * is `null` (because `late_short_hours` is ambiguous), so this safely returns `false`
 * instead of guessing short hours from `net_worked_mins`.
 */
export function isShortHoursDisplayFlag(record: AttendanceRecord): boolean {
  return record.backend_current_state === 'logged_out' && record.is_short_hours === true
}

export function matchesAttendanceSearch(
  record: AttendanceRecord,
  query: string,
): boolean {
  const term = query.trim().toLowerCase()
  if (!term) {
    return true
  }
  return (
    record.employee_name.toLowerCase().includes(term) ||
    record.employee_code.toLowerCase().includes(term)
  )
}

export function matchesAttendanceStatusFilter(
  record: AttendanceRecord,
  filter: AttendanceFilterStatus,
): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'active':
      return record.status === 'active'
    case 'on_break':
      return isBreakStatus(record.status)
    case 'paused':
      return record.status === 'authorized_pause'
    case 'late':
      return isLateOrOverBreakFlagged(record)
    case 'absent':
      // Only confirmed backend `uninformed_absence` counts as absent.
      // Approved leaves and unclassified `not_logged_in` records are excluded.
      return isUninformedAbsence(record)
    case 'logged_out':
      return record.status === 'logged_out'
  }
}

export function filterAttendanceRecords(
  records: readonly AttendanceRecord[],
  filters: Partial<Omit<AttendanceFilters, 'date'>>,
): AttendanceRecord[] {
  const department = filters.department ?? 'all'
  const status = filters.status ?? 'all'
  const search = filters.search ?? ''

  return records.filter((record) => {
    if (department !== 'all' && record.department !== department) {
      return false
    }
    if (!matchesAttendanceStatusFilter(record, status)) {
      return false
    }
    if (!matchesAttendanceSearch(record, search)) {
      return false
    }
    return true
  })
}

/**
 * Computes the six KPI counts plus leave/absence sub-counts from a complete
 * attendance dataset.
 *
 * NOTE: `late_or_over_break_flagged` is intentionally NOT mutually exclusive
 * with status-based counts (`total_active`, `currently_on_break`,
 * `authorized_pause`, `logged_out`).
 * `not_logged_in` counts backend `current_state === 'not_logged_in'`; approved
 * leaves and uninformed absences are broken out separately so unclassified
 * employees are never falsely reported as absent.
 */
export function computeAttendanceSummary(
  records: readonly AttendanceRecord[],
): AttendanceSummary {
  let total_active = 0
  let currently_on_break = 0
  let authorized_pause = 0
  let late_or_over_break_flagged = 0
  let not_logged_in = 0
  let logged_out = 0
  let approved_leave_count = 0
  let uninformed_absence_count = 0

  for (const record of records) {
    if (record.status === 'active') {
      total_active += 1
    } else if (isBreakStatus(record.status)) {
      currently_on_break += 1
    } else if (record.status === 'authorized_pause') {
      authorized_pause += 1
    } else if (record.status === 'not_logged_in') {
      not_logged_in += 1
    } else if (record.status === 'logged_out') {
      logged_out += 1
    }

    if (isLateOrOverBreakFlagged(record)) {
      late_or_over_break_flagged += 1
    }
    if (isApprovedLeave(record)) {
      approved_leave_count += 1
    }
    if (isUninformedAbsence(record)) {
      uninformed_absence_count += 1
    }
  }

  return {
    total_active,
    currently_on_break,
    authorized_pause,
    late_or_over_break_flagged,
    not_logged_in,
    logged_out,
    approved_leave_count,
    uninformed_absence_count,
    total_records: records.length,
  }
}

export function buildAttendanceDepartmentOptions(
  records: readonly AttendanceRecord[],
): FilterOption<string>[] {
  const unique = Array.from(
    new Set(records.map((record) => record.department.trim()).filter(Boolean)),
  ).sort()

  return [
    { label: 'All departments', value: 'all' },
    ...unique.map((department) => ({ label: department, value: department })),
  ]
}

/**
 * Computes live net worked minutes for an attendance record:
 * - If checked out or not checked in, returns server-confirmed `net_worked_minutes`.
 * - If currently checked in (`active`, `on_break`, or `paused`), computes elapsed time
 *   from `check_in_at` up to `nowMs`, minus completed and active break/pause durations.
 */
export function computeLiveNetWorkedMinutes(
  record: Pick<
    AttendanceRecord,
    | 'backend_current_state'
    | 'check_in_at'
    | 'check_out_at'
    | 'net_worked_minutes'
    | 'active_break'
    | 'break_history'
  >,
  nowMs: number = Date.now(),
): number {
  const serverMins = Math.max(0, Math.round(record.net_worked_minutes || 0))
  if (
    record.backend_current_state === 'logged_out' ||
    record.backend_current_state === 'not_logged_in' ||
    !record.check_in_at ||
    record.check_out_at
  ) {
    return serverMins
  }

  const checkInMs = new Date(record.check_in_at).getTime()
  if (!Number.isFinite(checkInMs)) {
    return serverMins
  }

  const elapsedMs = Math.max(0, nowMs - checkInMs)
  let breakMs = 0

  if (Array.isArray(record.break_history) && record.break_history.length > 0) {
    for (const brk of record.break_history) {
      const startMs = new Date(brk.started_at).getTime()
      if (!Number.isFinite(startMs)) continue
      const endMs = brk.ended_at ? new Date(brk.ended_at).getTime() : nowMs
      if (Number.isFinite(endMs) && endMs > startMs) {
        breakMs += endMs - startMs
      } else if (
        brk.ended_at &&
        brk.duration_minutes !== null &&
        brk.duration_minutes !== undefined
      ) {
        breakMs += Math.max(0, brk.duration_minutes) * 60_000
      }
    }
  } else if (record.active_break?.started_at) {
    const startMs = new Date(record.active_break.started_at).getTime()
    if (Number.isFinite(startMs) && nowMs > startMs) {
      breakMs += nowMs - startMs
    }
  }

  const liveMinutes = Math.floor(Math.max(0, elapsedMs - breakMs) / 60_000)
  return Math.max(liveMinutes, serverMins)
}
