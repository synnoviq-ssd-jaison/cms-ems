/**
 * Supported user-facing shift states (exactly 7).
 */
export type ShiftState =
  | 'not_logged_in'
  | 'active'
  | 'morning_break'
  | 'lunch_break'
  | 'evening_break'
  | 'authorized_pause'
  | 'logged_out'

export type BreakType = 'morning' | 'lunch' | 'evening'

export type GenderCategory = 'male' | 'female'

export type AttendanceEventType =
  | 'login'
  | 'morning_break_out'
  | 'morning_break_in'
  | 'lunch_break_out'
  | 'lunch_break_in'
  | 'evening_break_out'
  | 'evening_break_in'
  | 'authorized_pause'
  | 'resume'
  | 'logout'

export type AttendanceCalendarStatus =
  | 'present'
  | 'late_short_hours'
  | 'half_day'
  | 'approved_paid_leave'
  | 'approved_unpaid_leave'
  | 'uninformed_absence'

/**
 * Anchor captured from a backend response timestamp paired with the client's
 * monotonic clock (performance.now) strictly for smooth display ticking.
 * Authoritative timestamps and compliance decisions always come from the server.
 */
export interface ServerTimeSnapshot {
  /** ISO-8601 timestamp returned by the backend server. */
  serverTimestampIso: string
  /** IANA timezone asserted by the backend (expected: 'Asia/Kolkata'). */
  timezone: string
  /** Client monotonic reading (ms) captured when the response arrived. */
  capturedAtMonotonicMs: number
}

export interface BreakEligibility {
  eligible: boolean
  reason?: string | null
  slotStart?: string | null
  slotEnd?: string | null
  scheduledDurationMinutes?: number | null
  alreadyTaken?: boolean
}

export interface AttendanceActionEligibility {
  canCheckIn: boolean
  canCheckOut: boolean
  canResume: boolean
  canAuthorizedPause: boolean
  morningBreak: BreakEligibility
  lunchBreak: BreakEligibility
  eveningBreak: BreakEligibility
}

export interface ActiveBreakInfo {
  breakType: BreakType | 'authorized_pause'
  startedAt: string
  expectedEndAt: string | null
  scheduledDurationMinutes: number | null
  reason: string | null
  /** Server-reported overrun flag; official violations remain backend-controlled. */
  isOverrun: boolean
  overrunMinutes: number
}

export interface AttendanceSession {
  sessionId: string | null
  employeeId: string
  businessDate: string // YYYY-MM-DD in Asia/Kolkata
  shiftState: ShiftState
  checkInAt: string | null
  expectedCheckOutAt: string | null
  checkOutAt: string | null
  activeSegmentStartedAt: string | null
  activeBreak: ActiveBreakInfo | null
  netWorkedMinutes: number
  totalBreakMinutes: number
  targetMinutes: number
  isLateLogin: boolean
  lateByMinutes: number
  earlyCheckoutWarning: boolean
  genderCategory: GenderCategory | null
  eligibility: AttendanceActionEligibility
  serverTime: ServerTimeSnapshot
}

export interface AttendanceEvent {
  id: string
  sessionId: string
  employeeId: string
  eventType: AttendanceEventType
  occurredAt: string // Server ISO timestamp
  reason: string | null
  metadata?: {
    breakType?: BreakType
    isLate?: boolean
    isOverrun?: boolean
    overrunMinutes?: number
    earlyCheckout?: boolean
  }
}

export interface AuthorizedPauseRequest {
  reason: string
}

export interface DailyAttendanceSummary {
  employeeId: string
  businessDate: string
  netWorkedMinutes: number
  deficitMinutes: number
  excessMinutes: number
  targetMinutes: number
  halfDayThresholdMinutes: number
  isLateLogin: boolean
  lateByMinutes: number
  overBreakCount: number
  totalBreakMinutes: number
  status: AttendanceCalendarStatus | null
  serverTime: ServerTimeSnapshot
}

export interface ComplianceCounters {
  employeeId: string
  weekly: {
    rangeStart: string
    rangeEnd: string
    lateLoginCount: number
    overBreakCount: number
    workedMinutes: number
    targetMinutes: number
  }
  monthly: {
    year: number
    month: number // 1-12
    lateLoginCount: number
    overBreakCount: number
    workedMinutes: number
  }
  serverTime: ServerTimeSnapshot
}

export interface MonthlyCalendarRecord {
  date: string // YYYY-MM-DD
  status: AttendanceCalendarStatus | null
  netWorkedMinutes: number | null
  isLateLogin?: boolean
  overBreakCount?: number
  note?: string | null
}

export interface MonthlyAttendanceCalendarResponse {
  employeeId: string
  year: number
  month: number // 1-12
  records: MonthlyCalendarRecord[]
  serverTime: ServerTimeSnapshot
}

export interface AttendanceProfileSnapshot {
  employeeId: string
  session: AttendanceSession
  summary: DailyAttendanceSummary
  events: AttendanceEvent[]
  compliance: ComplianceCounters
  serverTime: ServerTimeSnapshot
}

export interface AttendanceActionResponse {
  session: AttendanceSession
  event: AttendanceEvent | null
  message?: string
  serverTime: ServerTimeSnapshot
}

export type AttendanceErrorCode =
  | 'BACKEND_NOT_CONFIGURED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'INVALID_TRANSITION'
  | 'MISSING_GENDER_CATEGORY'
  | 'CONFLICT'
  | 'NETWORK_ERROR'
  | 'UNKNOWN_ERROR'

export class AttendanceModuleError extends Error {
  readonly code: AttendanceErrorCode

  constructor(code: AttendanceErrorCode, message: string) {
    super(message)
    this.name = 'AttendanceModuleError'
    this.code = code
  }
}

export type AttendanceLoadState = 'idle' | 'loading' | 'ready' | 'unavailable' | 'error'
