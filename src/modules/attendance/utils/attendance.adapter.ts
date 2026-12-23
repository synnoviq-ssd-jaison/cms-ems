import {
  SYNNOVIQ_DEFAULT_SHIFT_CONFIG,
  type AttendanceBreakDetail,
  type AttendanceBreakType,
  type AttendanceDelayFlag,
  type AttendanceRecord,
  type AttendanceStatus,
  type BackendActiveBreak,
  type BackendAttendanceSessionRecord,
  type BackendBreakType,
  type GenderCategory,
  type LunchSlot,
  type ShiftScheduleConfig,
} from '@/modules/attendance/types/director-board.types'

/**
 * Pure adapter mapping Jaison's confirmed Phase 3–4 backend attendance session
 * shape to the frontend `AttendanceRecord` display model.
 *
 * - Does not recalculate shift violations, late login, or over-break rules.
 * - Does not infer gender from employee names.
 * - Does not fabricate completed break history or pause reasons.
 * - Does not derive an authoritative short-hours outcome from `net_worked_mins`.
 */

function formatMinutesLabel(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  const hours = Math.floor(total / 60)
  const mins = total % 60
  if (hours === 0) {
    return `+${mins}m`
  }
  return `+${hours}h ${mins}m`
}

function mapBreakType(breakType: BackendBreakType): AttendanceBreakType | null {
  switch (breakType) {
    case 'morning':
      return 'morning_break'
    case 'lunch':
      return 'lunch_break'
    case 'evening':
      return 'evening_break'
    case 'authorized_pause':
      return 'authorized_pause'
    default:
      return null
  }
}

export function resolveLunchSlotFromGender(
  genderCategory: GenderCategory | null | undefined,
  config: ShiftScheduleConfig = SYNNOVIQ_DEFAULT_SHIFT_CONFIG,
): LunchSlot | null {
  if (genderCategory === 'male') {
    const slot = `${config.male_lunch_break.start}-${config.male_lunch_break.end}`
    if (slot === '12:30-13:00' || slot === '13:00-13:30') {
      return slot
    }
    return null
  }

  if (genderCategory === 'female') {
    const slot = `${config.female_lunch_break.start}-${config.female_lunch_break.end}`
    if (slot === '12:30-13:00' || slot === '13:00-13:30') {
      return slot
    }
    return null
  }

  return null
}

function mapActiveBreak(
  activeBreak: BackendActiveBreak | null | undefined,
): AttendanceBreakDetail | null {
  if (!activeBreak) {
    return null
  }

  const mappedType = mapBreakType(activeBreak.break_type)
  if (!mappedType) {
    return null
  }

  return {
    id: activeBreak.id,
    type: mappedType,
    started_at: activeBreak.started_at,
    ended_at: activeBreak.ended_at,
    duration_minutes: activeBreak.duration_mins,
    reason: activeBreak.reason?.trim() || null,
    is_over_break: Boolean(activeBreak.is_over_break),
  }
}

function mapAttendanceStatus(
  currentState: BackendAttendanceSessionRecord['current_state'],
  activeBreak: BackendActiveBreak | null | undefined,
): AttendanceStatus {
  switch (currentState) {
    case 'active':
      return 'active'
    case 'not_logged_in':
      return 'not_logged_in'
    case 'logged_out':
      return 'logged_out'
    case 'paused':
      return 'authorized_pause'
    case 'on_break': {
      if (activeBreak?.break_type === 'morning') {
        return 'morning_break'
      }
      if (activeBreak?.break_type === 'lunch') {
        return 'lunch_break'
      }
      if (activeBreak?.break_type === 'evening') {
        return 'evening_break'
      }
      // Missing or inconsistent break detail while `on_break`: do not guess a specific break type.
      return 'on_break_unspecified'
    }
  }
}

function buildDelayFlags(
  session: BackendAttendanceSessionRecord,
): AttendanceDelayFlag[] {
  const flags: AttendanceDelayFlag[] = []

  if (session.late_mins > 0) {
    flags.push({
      type: 'late_login',
      minutes: session.late_mins,
      label: `Late ${formatMinutesLabel(session.late_mins)}`,
    })
  }

  if (session.over_break_mins > 0) {
    flags.push({
      type: 'over_break',
      minutes: session.over_break_mins,
      label: `Over-Break ${formatMinutesLabel(session.over_break_mins)}`,
    })
  }

  // Only surface `late_short_hours` once the shift is logged out, and keep its
  // combined meaning because the backend does not expose a distinct short-hours flag.
  if (
    session.current_state === 'logged_out' &&
    session.daily_status === 'late_short_hours'
  ) {
    flags.push({
      type: 'late_short_hours',
      minutes: 0,
      label: 'Late / Short Hours',
    })
  }

  return flags
}

export function mapBackendSessionToAttendanceRecord(
  session: BackendAttendanceSessionRecord,
  config: ShiftScheduleConfig = SYNNOVIQ_DEFAULT_SHIFT_CONFIG,
): AttendanceRecord {
  const normalizedGender: GenderCategory | null =
    session.gender_category === 'male' || session.gender_category === 'female'
      ? session.gender_category
      : null

  const mappedActiveBreak = mapActiveBreak(session.active_break)
  const mappedBreakHistory = Array.isArray(session.attendance_breaks)
    ? session.attendance_breaks
        .map((brk) => mapActiveBreak(brk))
        .filter((brk): brk is AttendanceBreakDetail => brk !== null)
    : null

  const authorizedPauseReason =
    session.current_state === 'paused' ||
    session.active_break?.break_type === 'authorized_pause'
      ? session.active_break?.reason?.trim() || null
      : null

  const sessionId = session.id ?? null

  return {
    session_id: sessionId,
    has_session: Boolean(sessionId),
    employee_id: session.user_id,
    employee_code: session.employee_code,
    employee_name: session.full_name,
    department: session.department,
    gender_category: normalizedGender,
    attendance_date_ist: session.work_date,
    lunch_slot: resolveLunchSlotFromGender(normalizedGender, config),
    backend_current_state: session.current_state,
    status: mapAttendanceStatus(session.current_state, session.active_break),
    daily_status: session.daily_status,
    check_in_at: session.check_in_at,
    check_out_at: session.check_out_at,
    active_break: mappedActiveBreak,
    break_history: mappedBreakHistory,
    authorized_pause_reason: authorizedPauseReason,
    net_worked_minutes: session.net_worked_mins,
    target_work_minutes: config.net_work_target_mins,
    late_minutes: session.late_mins,
    over_break_minutes: session.over_break_mins,
    // Backend contract does not expose a distinct short-hours boolean.
    is_short_hours: null,
    delay_flags: buildDelayFlags(session),
  }
}

export function mapBackendSessionsToAttendanceRecords(
  sessions: readonly BackendAttendanceSessionRecord[],
  config: ShiftScheduleConfig = SYNNOVIQ_DEFAULT_SHIFT_CONFIG,
): AttendanceRecord[] {
  return sessions.map((session) =>
    mapBackendSessionToAttendanceRecord(session, config),
  )
}
