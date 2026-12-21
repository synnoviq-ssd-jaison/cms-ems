import type { BadgeVariant } from '@/components/ui/badge'
import type { UserProfile } from '@/modules/auth'
import {
  ATTENDANCE_TIMEZONE,
  CALENDAR_STATUS_LABELS,
  MAX_PAUSE_REASON_LENGTH,
  OFFICIAL_ATTENDANCE_SCHEDULE,
  SHIFT_STATE_LABELS,
} from '@/modules/attendance/constants/attendance.constants'
import type {
  ActiveBreakInfo,
  AttendanceCalendarStatus,
  AttendanceSession,
  BreakType,
  GenderCategory,
  MonthlyCalendarRecord,
  ServerTimeSnapshot,
  ShiftState,
} from '@/modules/attendance/types/attendance.types'
import { canViewEmployeeLeaveDetails } from '@/modules/users/utils/employee-profile'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

/**
 * Returns the monotonic clock reading in milliseconds when available.
 * Used exclusively to measure elapsed time since the last server snapshot.
 */
export function getMonotonicNowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now()
  }
  return Date.now()
}

/**
 * Builds a ServerTimeSnapshot from an ISO timestamp returned by the backend.
 */
export function createServerTimeSnapshot(
  serverTimestampIso: string,
  timezone: string = ATTENDANCE_TIMEZONE,
  capturedAtMonotonicMs: number = getMonotonicNowMs(),
): ServerTimeSnapshot {
  return {
    serverTimestampIso,
    timezone,
    capturedAtMonotonicMs,
  }
}

/**
 * Computes the server-anchored epoch milliseconds for display-only ticking.
 * Uses only the server timestamp snapshot plus monotonic elapsed duration.
 */
export function getServerAnchoredNowMs(
  snapshot: ServerTimeSnapshot | null | undefined,
  currentMonotonicMs: number = getMonotonicNowMs(),
): number | null {
  if (!snapshot?.serverTimestampIso) {
    return null
  }
  const baseMs = Date.parse(snapshot.serverTimestampIso)
  if (!Number.isFinite(baseMs)) {
    return null
  }
  const elapsedMs = Math.max(0, currentMonotonicMs - snapshot.capturedAtMonotonicMs)
  return baseMs + elapsedMs
}

/**
 * Computes display-only elapsed seconds from a server-provided start ISO timestamp
 * anchored against the latest server time snapshot + monotonic delta.
 */
export function computeServerAnchoredElapsedSeconds(
  startedAtIso: string | null | undefined,
  serverAnchoredNowMs: number | null,
): number {
  if (!startedAtIso || serverAnchoredNowMs === null) {
    return 0
  }
  const startMs = Date.parse(startedAtIso)
  if (!Number.isFinite(startMs)) {
    return 0
  }
  return Math.max(0, Math.floor((serverAnchoredNowMs - startMs) / 1000))
}

/**
 * Computes display-only net active working minutes for the live progress bar.
 * When active, adds the elapsed seconds of the current active segment to the
 * server-confirmed netWorkedMinutes baseline.
 */
export function computeLiveWorkedSeconds(
  session: Pick<
    AttendanceSession,
    'shiftState' | 'netWorkedMinutes' | 'activeSegmentStartedAt'
  >,
  serverAnchoredNowMs: number | null,
): number {
  const baseSeconds = Math.max(0, Math.round(session.netWorkedMinutes * 60))
  if (session.shiftState !== 'active' || !session.activeSegmentStartedAt) {
    return baseSeconds
  }
  return baseSeconds + computeServerAnchoredElapsedSeconds(
    session.activeSegmentStartedAt,
    serverAnchoredNowMs,
  )
}

/**
 * Computes display-only break/pause overrun status anchored on server timestamps.
 * Official violations remain strictly backend-controlled.
 */
export function getDisplayBreakOverrun(
  activeBreak: ActiveBreakInfo | null,
  serverAnchoredNowMs: number | null,
): { isOverrun: boolean; overrunSeconds: number; elapsedSeconds: number; source: 'server' | 'display_estimate' | 'none' } {
  if (!activeBreak) {
    return { isOverrun: false, overrunSeconds: 0, elapsedSeconds: 0, source: 'none' }
  }
  const elapsedSeconds = computeServerAnchoredElapsedSeconds(
    activeBreak.startedAt,
    serverAnchoredNowMs,
  )

  if (activeBreak.isOverrun) {
    const serverOverrunSeconds = Math.max(0, Math.round(activeBreak.overrunMinutes * 60))
    const estimatedFromStart =
      activeBreak.scheduledDurationMinutes !== null
        ? Math.max(0, elapsedSeconds - activeBreak.scheduledDurationMinutes * 60)
        : 0
    return {
      isOverrun: true,
      overrunSeconds: Math.max(serverOverrunSeconds, estimatedFromStart),
      elapsedSeconds,
      source: 'server',
    }
  }

  if (
    activeBreak.scheduledDurationMinutes !== null &&
    activeBreak.scheduledDurationMinutes > 0 &&
    elapsedSeconds > activeBreak.scheduledDurationMinutes * 60
  ) {
    return {
      isOverrun: true,
      overrunSeconds: elapsedSeconds - activeBreak.scheduledDurationMinutes * 60,
      elapsedSeconds,
      source: 'display_estimate',
    }
  }

  return {
    isOverrun: false,
    overrunSeconds: 0,
    elapsedSeconds,
    source: 'none',
  }
}

export function formatDurationHms(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':')
}

export function formatMinutesAsHoursMinutes(totalMinutes: number | null | undefined): string {
  if (totalMinutes === null || totalMinutes === undefined || !Number.isFinite(totalMinutes)) {
    return '—'
  }
  const safe = Math.max(0, Math.round(totalMinutes))
  const hours = Math.floor(safe / 60)
  const minutes = safe % 60
  if (hours === 0) {
    return `${minutes}m`
  }
  if (minutes === 0) {
    return `${hours}h`
  }
  return `${hours}h ${minutes}m`
}

export function formatKolkataTime(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) {
    return '—'
  }
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: ATTENDANCE_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(date)
    .replace(/\b(am|pm)\b/gi, (match) => match.toUpperCase())
}

export function formatKolkataTimeWithSeconds(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) {
    return '—'
  }
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: ATTENDANCE_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })
    .format(date)
    .replace(/\b(am|pm)\b/gi, (match) => match.toUpperCase())
}

export function formatKolkataDateLabel(isoDateOrTimestamp: string | null | undefined): string {
  if (!isoDateOrTimestamp) {
    return '—'
  }
  const trimmed = isoDateOrTimestamp.trim()
  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T00:00:00+05:30`)
    : new Date(trimmed)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: ATTENDANCE_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/**
 * Returns the Kolkata business date (YYYY-MM-DD) from a server ISO timestamp.
 */
export function getKolkataDateFromServerIso(serverIso: string | null | undefined): string | null {
  if (!serverIso) {
    return null
  }
  const date = new Date(serverIso)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ATTENDANCE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const year = parts.find((p) => p.type === 'year')?.value
  const month = parts.find((p) => p.type === 'month')?.value
  const day = parts.find((p) => p.type === 'day')?.value
  if (!year || !month || !day) {
    return null
  }
  return `${year}-${month}-${day}`
}

export function formatMonthYearLabel(year: number, month: number): string {
  const date = new Date(Date.UTC(year, month - 1, 1))
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function getPreviousMonth(year: number, month: number): { year: number; month: number } {
  if (month <= 1) {
    return { year: year - 1, month: 12 }
  }
  return { year, month: month - 1 }
}

export function getNextMonth(year: number, month: number): { year: number; month: number } {
  if (month >= 12) {
    return { year: year + 1, month: 1 }
  }
  return { year, month: month + 1 }
}

/**
 * Returns the official lunch slot based on gender_category.
 * Never silently defaults when gender_category is missing.
 */
export function getLunchBreakSlotForGender(
  genderCategory: GenderCategory | null | undefined,
): {
  start: string
  end: string
  durationMinutes: number
  label: string
} | null {
  if (genderCategory === 'male') {
    return OFFICIAL_ATTENDANCE_SCHEDULE.lunchBreaks.male
  }
  if (genderCategory === 'female') {
    return OFFICIAL_ATTENDANCE_SCHEDULE.lunchBreaks.female
  }
  return null
}

export function formatGenderCategoryLabel(
  genderCategory: GenderCategory | null | undefined,
): string {
  if (genderCategory === 'male') {
    return 'Male'
  }
  if (genderCategory === 'female') {
    return 'Female'
  }
  return 'Not specified'
}

export function getShiftStateBadge(state: ShiftState): {
  label: string
  variant: BadgeVariant
} {
  switch (state) {
    case 'not_logged_in':
      return { label: SHIFT_STATE_LABELS[state], variant: 'muted' }
    case 'active':
      return { label: SHIFT_STATE_LABELS[state], variant: 'success' }
    case 'morning_break':
    case 'lunch_break':
    case 'evening_break':
      return { label: SHIFT_STATE_LABELS[state], variant: 'info' }
    case 'authorized_pause':
      return { label: SHIFT_STATE_LABELS[state], variant: 'warning' }
    case 'logged_out':
      return { label: SHIFT_STATE_LABELS[state], variant: 'secondary' }
  }
}

export function getCalendarStatusBadge(status: AttendanceCalendarStatus): {
  label: string
  variant: BadgeVariant
} {
  switch (status) {
    case 'present':
      return { label: CALENDAR_STATUS_LABELS[status], variant: 'success' }
    case 'late_short_hours':
      return { label: CALENDAR_STATUS_LABELS[status], variant: 'warning' }
    case 'half_day':
      return { label: CALENDAR_STATUS_LABELS[status], variant: 'warning' }
    case 'approved_paid_leave':
      return { label: CALENDAR_STATUS_LABELS[status], variant: 'info' }
    case 'approved_unpaid_leave':
      return { label: CALENDAR_STATUS_LABELS[status], variant: 'secondary' }
    case 'uninformed_absence':
      return { label: CALENDAR_STATUS_LABELS[status], variant: 'destructive' }
  }
}

export function getDailyProgressPercentage(
  workedMinutes: number,
  targetMinutes: number = OFFICIAL_ATTENDANCE_SCHEDULE.standardDailyTargetMinutes,
): number {
  if (!Number.isFinite(workedMinutes) || !Number.isFinite(targetMinutes) || targetMinutes <= 0) {
    return 0
  }
  return Math.min(100, Math.max(0, Math.round((workedMinutes / targetMinutes) * 100)))
}

export function isOnBreakOrPause(state: ShiftState): boolean {
  return (
    state === 'morning_break' ||
    state === 'lunch_break' ||
    state === 'evening_break' ||
    state === 'authorized_pause'
  )
}

/**
 * Validates the Authorized Pause reason input.
 */
export function validatePauseReason(rawReason: string): {
  valid: boolean
  reason: string
  error: string | null
} {
  const trimmed = rawReason.trim()
  if (!trimmed) {
    return {
      valid: false,
      reason: '',
      error: 'Please enter a valid reason for the authorized pause.',
    }
  }
  if (trimmed.length > MAX_PAUSE_REASON_LENGTH) {
    return {
      valid: false,
      reason: trimmed,
      error: `Reason must be ${MAX_PAUSE_REASON_LENGTH} characters or fewer.`,
    }
  }
  return {
    valid: true,
    reason: trimmed,
    error: null,
  }
}

export interface AttendanceActionControlState {
  checkInEnabled: boolean
  morningBreakEnabled: boolean
  lunchBreakEnabled: boolean
  lunchBreakDisabledReason: string | null
  eveningBreakEnabled: boolean
  authorizedPauseEnabled: boolean
  resumeEnabled: boolean
  checkOutEnabled: boolean
}

/**
 * Derives UI control availability strictly from server-provided shift state,
 * server-provided eligibility flags, gender_category presence, and pending state.
 */
export function resolveAttendanceActionControls(
  session: AttendanceSession | null | undefined,
  options: { isMutating?: boolean; genderCategoryOverride?: GenderCategory | null } = {},
): AttendanceActionControlState {
  const isMutating = options.isMutating ?? false
  if (!session || isMutating) {
    return {
      checkInEnabled: false,
      morningBreakEnabled: false,
      lunchBreakEnabled: false,
      lunchBreakDisabledReason: null,
      eveningBreakEnabled: false,
      authorizedPauseEnabled: false,
      resumeEnabled: false,
      checkOutEnabled: false,
    }
  }

  const effectiveGender =
    options.genderCategoryOverride !== undefined
      ? options.genderCategoryOverride
      : session.genderCategory

  const { shiftState, eligibility } = session
  const isActive = shiftState === 'active'
  const isBreakOrPause = isOnBreakOrPause(shiftState)

  const hasGender = effectiveGender === 'male' || effectiveGender === 'female'
  const lunchBreakEnabled = isActive && hasGender && eligibility.lunchBreak.eligible
  let lunchBreakDisabledReason: string | null = null
  if (isActive && !hasGender) {
    lunchBreakDisabledReason = 'Gender category is required to determine your lunch slot.'
  } else if (isActive && !eligibility.lunchBreak.eligible) {
    lunchBreakDisabledReason = eligibility.lunchBreak.reason ?? 'Lunch break is not currently eligible.'
  }

  return {
    checkInEnabled: shiftState === 'not_logged_in' && eligibility.canCheckIn,
    morningBreakEnabled: isActive && eligibility.morningBreak.eligible,
    lunchBreakEnabled,
    lunchBreakDisabledReason,
    eveningBreakEnabled: isActive && eligibility.eveningBreak.eligible,
    authorizedPauseEnabled: isActive && eligibility.canAuthorizedPause,
    resumeEnabled: isBreakOrPause && eligibility.canResume,
    checkOutEnabled: (isActive || isBreakOrPause) && eligibility.canCheckOut,
  }
}

export function shouldConfirmEarlyCheckout(
  session: Pick<
    AttendanceSession,
    'earlyCheckoutWarning' | 'netWorkedMinutes' | 'targetMinutes'
  >,
): {
  requiresConfirmation: boolean
  reason: string | null
} {
  const target = session.targetMinutes || OFFICIAL_ATTENDANCE_SCHEDULE.standardDailyTargetMinutes
  const isShortMinutes = session.netWorkedMinutes < target
  if (session.earlyCheckoutWarning && isShortMinutes) {
    return {
      requiresConfirmation: true,
      reason: `Server indicates an early checkout with ${formatMinutesAsHoursMinutes(session.netWorkedMinutes)} worked against the ${formatMinutesAsHoursMinutes(target)} daily target.`,
    }
  }
  if (session.earlyCheckoutWarning) {
    return {
      requiresConfirmation: true,
      reason: 'Server indicates this is earlier than the scheduled 6:30 PM IST checkout time.',
    }
  }
  if (isShortMinutes) {
    const deficit = Math.max(0, Math.round(target - session.netWorkedMinutes))
    return {
      requiresConfirmation: true,
      reason: `Your server-confirmed net worked time (${formatMinutesAsHoursMinutes(session.netWorkedMinutes)}) is ${formatMinutesAsHoursMinutes(deficit)} short of the ${formatMinutesAsHoursMinutes(target)} daily target.`,
    }
  }
  return {
    requiresConfirmation: false,
    reason: null,
  }
}

export function getBreakLabel(breakType: BreakType | 'authorized_pause'): string {
  switch (breakType) {
    case 'morning':
      return 'Morning Break'
    case 'lunch':
      return 'Lunch Break'
    case 'evening':
      return 'Evening Break'
    case 'authorized_pause':
      return 'Authorized Pause'
  }
}

/**
 * Reuses the repository's existing employee visibility policy:
 * directors, system_managers, same-department dept_leads, and the employee themselves.
 * Frontend visibility never replaces backend authorization.
 */
export function canViewEmployeeAttendance(
  viewer: Pick<UserProfile, 'id' | 'role' | 'email' | 'department'> | null | undefined,
  employee: Pick<EmployeeRecord, 'id' | 'email' | 'department'> | null | undefined,
): boolean {
  if (!viewer || !employee) {
    return false
  }
  return canViewEmployeeLeaveDetails(viewer, employee)
}

/**
 * Attendance mutations apply strictly to the authenticated employee.
 */
export function canPerformAttendanceActions(
  viewer: Pick<UserProfile, 'id' | 'is_active'> | null | undefined,
  targetEmployeeId: string | null | undefined,
): boolean {
  if (!viewer || !viewer.is_active || !targetEmployeeId) {
    return false
  }
  return viewer.id === targetEmployeeId
}

export type CalendarCellKind =
  | 'padding'
  | 'weekly_off'
  | 'future'
  | 'missing'
  | 'recorded'

export interface AttendanceCalendarCell {
  key: string
  date: string | null // YYYY-MM-DD for in-month cells
  dayOfMonth: number | null
  dayOfWeek: number | null // 0=Sun..6=Sat
  isCurrentMonth: boolean
  isSunday: boolean
  isToday: boolean
  isFuture: boolean
  kind: CalendarCellKind
  status: AttendanceCalendarStatus | null
  record: MonthlyCalendarRecord | null
}

/**
 * Builds a Monday-to-Sunday monthly calendar grid.
 * - Sunday is explicitly marked `weekly_off`.
 * - Future dates (relative to server Kolkata date when provided) are marked `future`.
 * - Missing dates without backend records are marked `missing` — NEVER `uninformed_absence`.
 * - Recorded dates render the backend-provided status verbatim with zero invented precedence rules.
 */
export function buildMonthlyAttendanceCalendarGrid(params: {
  year: number
  month: number // 1-12
  records: readonly MonthlyCalendarRecord[]
  serverTodayDate?: string | null
}): AttendanceCalendarCell[] {
  const { year, month, records, serverTodayDate = null } = params
  const firstDayUtc = new Date(Date.UTC(year, month - 1, 1))
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()

  // Convert JS Sunday=0..Saturday=6 into Monday-first offset (Mon=0..Sun=6)
  const firstDayOffset = (firstDayUtc.getUTCDay() + 6) % 7
  const recordMap = new Map<string, MonthlyCalendarRecord>()
  for (const record of records) {
    recordMap.set(record.date, record)
  }

  const cells: AttendanceCalendarCell[] = []

  for (let i = 0; i < firstDayOffset; i += 1) {
    cells.push({
      key: `pad-start-${i}`,
      date: null,
      dayOfMonth: null,
      dayOfWeek: null,
      isCurrentMonth: false,
      isSunday: false,
      isToday: false,
      isFuture: false,
      kind: 'padding',
      status: null,
      record: null,
    })
  }

  const monthPadded = String(month).padStart(2, '0')
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dayPadded = String(day).padStart(2, '0')
    const dateStr = `${year}-${monthPadded}-${dayPadded}`
    const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
    const isSunday = dayOfWeek === OFFICIAL_ATTENDANCE_SCHEDULE.weeklyOffDay
    const isToday = serverTodayDate !== null && dateStr === serverTodayDate
    const isFuture = serverTodayDate !== null && dateStr > serverTodayDate
    const record = recordMap.get(dateStr) ?? null

    let kind: CalendarCellKind
    let status: AttendanceCalendarStatus | null = null

    if (isSunday) {
      kind = 'weekly_off'
      status = record?.status ?? null
    } else if (isFuture) {
      kind = 'future'
      status = record?.status ?? null
    } else if (record && record.status !== null) {
      kind = 'recorded'
      status = record.status
    } else {
      kind = 'missing'
      status = null
    }

    cells.push({
      key: dateStr,
      date: dateStr,
      dayOfMonth: day,
      dayOfWeek,
      isCurrentMonth: true,
      isSunday,
      isToday,
      isFuture,
      kind,
      status,
      record,
    })
  }

  const remainder = cells.length % 7
  if (remainder !== 0) {
    const trailing = 7 - remainder
    for (let i = 0; i < trailing; i += 1) {
      cells.push({
        key: `pad-end-${i}`,
        date: null,
        dayOfMonth: null,
        dayOfWeek: null,
        isCurrentMonth: false,
        isSunday: false,
        isToday: false,
        isFuture: false,
        kind: 'padding',
        status: null,
        record: null,
      })
    }
  }

  return cells
}
