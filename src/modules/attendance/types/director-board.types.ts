/**
 * Attendance backend transport models & frontend display models.
 *
 * IMPORTANT:
 * - Backend transport types (`Backend*`) are manually authored from Jaison's
 *   confirmed Phase 3–4 contract (migrations 014–015). They are NOT generated
 *   Supabase database types.
 * - Frontend display models (`AttendanceRecord`, etc.) are mapped from backend
 *   responses by `mapBackendSessionToAttendanceRecord` in `attendance.adapter.ts`.
 */

// ---------------------------------------------------------------------------
// Confirmed Backend Contract Types (Phase 3–4 / migrations 014–015)
// ---------------------------------------------------------------------------

export type GenderCategory = 'male' | 'female'

export type BackendAttendanceCurrentState =
  | 'not_logged_in'
  | 'active'
  | 'on_break'
  | 'paused'
  | 'logged_out'

export type BackendBreakType =
  | 'morning'
  | 'lunch'
  | 'evening'
  | 'authorized_pause'

export type BackendDailyStatus =
  | 'present'
  | 'late_short_hours'
  | 'half_day'
  | 'approved_paid_leave'
  | 'approved_unpaid_leave'
  | 'uninformed_absence'

export interface BackendActiveBreak {
  id: string
  break_type: BackendBreakType
  reason: string | null
  started_at: string
  ended_at: string | null
  duration_mins: number | null
  is_over_break: boolean
}

export interface BackendAttendanceSessionRecord {
  /** Nullable for active roster employees with no `attendance_sessions` row yet. */
  id: string | null
  user_id: string
  employee_code: string
  full_name: string
  department: string
  gender_category: GenderCategory | null
  /** Business calendar date in Asia/Kolkata (`YYYY-MM-DD`). */
  work_date: string
  check_in_at: string | null
  check_out_at: string | null
  current_state: BackendAttendanceCurrentState
  net_worked_mins: number
  late_mins: number
  over_break_mins: number
  /** Nullable while attendance is still in progress. */
  daily_status: BackendDailyStatus | null
  /** Currently open break (`ended_at IS NULL`), if any. */
  active_break: BackendActiveBreak | null
  /**
   * Optional nested break history from future history queries
   * (`attendance_breaks(*)`). Absent/null when only open break is returned.
   */
  attendance_breaks?: readonly BackendActiveBreak[] | null
}

// ---------------------------------------------------------------------------
// Provisional Shift Schedule Config Representation (`SYNNOVIQ_DEFAULT`)
// ---------------------------------------------------------------------------

export type ShiftWorkingDay =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'

export interface ShiftBreakWindow {
  /** 24-hour IST time (`HH:mm`). */
  start: string
  /** 24-hour IST time (`HH:mm`). */
  end: string
}

export interface ShiftScheduleConfig {
  config_key: string
  timezone: string
  working_days: readonly ShiftWorkingDay[]
  weekly_holiday: 'sunday'
  login_time: string
  logout_time: string
  net_work_target_mins: number
  morning_break: ShiftBreakWindow
  male_lunch_break: ShiftBreakWindow
  female_lunch_break: ShiftBreakWindow
  evening_break: ShiftBreakWindow
}

export const SYNNOVIQ_DEFAULT_SHIFT_CONFIG: ShiftScheduleConfig = {
  config_key: 'SYNNOVIQ_DEFAULT',
  timezone: 'Asia/Kolkata',
  working_days: [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
  ],
  weekly_holiday: 'sunday',
  login_time: '09:30',
  logout_time: '18:30',
  net_work_target_mins: 490,
  morning_break: { start: '11:20', end: '11:30' },
  male_lunch_break: { start: '12:30', end: '13:00' },
  female_lunch_break: { start: '13:00', end: '13:30' },
  evening_break: { start: '16:20', end: '16:30' },
}

// ---------------------------------------------------------------------------
// Frontend Display Models (Derived via `attendance.adapter.ts`)
// ---------------------------------------------------------------------------

export const TARGET_WORK_DURATION_MINUTES =
  SYNNOVIQ_DEFAULT_SHIFT_CONFIG.net_work_target_mins

export type LunchSlot = '12:30-13:00' | '13:00-13:30'

export const LUNCH_SLOT_LABELS: Record<LunchSlot, string> = {
  '12:30-13:00': '12:30 PM – 1:00 PM IST',
  '13:00-13:30': '1:00 PM – 1:30 PM IST',
}

export type AttendanceStatus =
  | 'active'
  | 'morning_break'
  | 'lunch_break'
  | 'evening_break'
  | 'on_break_unspecified'
  | 'authorized_pause'
  | 'logged_out'
  | 'not_logged_in'

export type AttendanceBreakType =
  | 'morning_break'
  | 'lunch_break'
  | 'evening_break'
  | 'authorized_pause'

export interface AttendanceBreakDetail {
  id: string
  type: AttendanceBreakType
  started_at: string
  ended_at: string | null
  duration_minutes: number | null
  reason: string | null
  is_over_break: boolean
}

/**
 * Delay flags are stored separately from `AttendanceStatus` because an active
 * or on-break employee can also carry a `late_login` or `over_break` flag.
 *
 * NOTE: The confirmed backend contract returns `daily_status: 'late_short_hours'`,
 * which combines late login and short hours without a separate `is_short_hours`
 * boolean. The frontend therefore emits `late_short_hours` rather than guessing
 * an authoritative short-hours violation.
 */
export type AttendanceDelayFlagType =
  | 'late_login'
  | 'over_break'
  | 'late_short_hours'

export interface AttendanceDelayFlag {
  type: AttendanceDelayFlagType
  minutes: number
  label: string
}

export interface AttendanceRecord {
  /** Nullable for roster employees without an `attendance_sessions` row. Never fabricated. */
  session_id: string | null
  /** Distinguishes a real attendance session row from an unlogged roster placeholder. */
  has_session: boolean
  employee_id: string
  employee_code: string
  employee_name: string
  department: string
  gender_category: GenderCategory | null
  /** Business calendar date in Asia/Kolkata (`YYYY-MM-DD`). */
  attendance_date_ist: string
  /** Derived from `gender_category` and shift config; `null` if gender is missing. */
  lunch_slot: LunchSlot | null
  /** Preserved backend `current_state` value. */
  backend_current_state: BackendAttendanceCurrentState
  /** Mapped UI status combining `current_state` and `active_break.break_type`. */
  status: AttendanceStatus
  /** Preserved backend `daily_status` (`null` while shift is in progress). */
  daily_status: BackendDailyStatus | null
  check_in_at: string | null
  check_out_at: string | null
  /** Currently active open break or pause from backend. */
  active_break: AttendanceBreakDetail | null
  /** Nested break history when provided by history queries; `null` otherwise. */
  break_history: readonly AttendanceBreakDetail[] | null
  authorized_pause_reason: string | null
  net_worked_minutes: number
  /** Daily net target in minutes from shift config (490m = 8h 10m). */
  target_work_minutes: number
  late_minutes: number
  over_break_minutes: number
  /**
   * Always `null` under the current contract because the backend does not expose
   * a distinct short-hours boolean separate from `late_short_hours`.
   */
  is_short_hours: boolean | null
  delay_flags: readonly AttendanceDelayFlag[]
}

/**
 * Summary counts for the six Director Live Attendance Board KPI categories.
 *
 * NOTE: `late_or_over_break_flagged` is non-exclusive and MAY overlap with
 * `total_active`, `currently_on_break`, `authorized_pause`, and `logged_out`.
 * `not_logged_in` tracks backend `current_state === 'not_logged_in'` and does
 * NOT classify approved leave or unclassified employees as uninformed absence.
 */
export interface AttendanceSummary {
  total_active: number
  currently_on_break: number
  authorized_pause: number
  late_or_over_break_flagged: number
  not_logged_in: number
  logged_out: number
  approved_leave_count: number
  uninformed_absence_count: number
  total_records: number
}

export type AttendanceFilterStatus =
  | 'all'
  | 'active'
  | 'on_break'
  | 'paused'
  | 'late'
  | 'absent'
  | 'logged_out'

export interface AttendanceFilters {
  /** Selected business date in IST (`YYYY-MM-DD`). */
  date: string
  /** `'all'` or exact department name. */
  department: string
  /** Free-text search matched against employee name or employee code. */
  search: string
  status: AttendanceFilterStatus
}

export type AttendanceDataSource = 'supabase_live' | 'mock_demo' | 'unavailable'

export interface AttendanceListResponse {
  records: AttendanceRecord[]
  attendance_date_ist: string
  data_source: AttendanceDataSource
  is_demo_data: boolean
}

export interface AttendanceSummaryResponse {
  summary: AttendanceSummary
  attendance_date_ist: string
  data_source: AttendanceDataSource
  is_demo_data: boolean
}

export interface EmployeeAttendanceResponse {
  employee_id: string
  records: AttendanceRecord[]
  data_source: AttendanceDataSource
  is_demo_data: boolean
}

export type AttendanceErrorCode =
  | 'FORBIDDEN'
  | 'INVALID_DATE'
  | 'BACKEND_UNAVAILABLE'
  | 'FETCH_FAILED'

export class AttendanceModuleError extends Error {
  readonly code: AttendanceErrorCode

  constructor(code: AttendanceErrorCode, message: string) {
    super(message)
    this.name = 'AttendanceModuleError'
    this.code = code
  }
}
