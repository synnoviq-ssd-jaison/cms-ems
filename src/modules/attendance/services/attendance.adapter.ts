import { supabaseAttendanceAdapter } from '@/modules/attendance/services/supabase-attendance.adapter'
import {
  AttendanceModuleError,
  type AttendanceActionResponse,
  type AttendanceProfileSnapshot,
  type AttendanceSession,
  type AuthorizedPauseRequest,
  type BreakType,
  type MonthlyAttendanceCalendarResponse,
} from '@/modules/attendance/types/attendance.types'

/**
 * Isolated typed adapter boundary for attendance backend integration.
 *
 * STATUS: PENDING BACKEND CONTRACTS (owner: Jaison).
 * No production attendance endpoints or Supabase RPCs exist yet.
 * Do NOT invent production URLs or enable mock/fixture data in production.
 *
 * Once Jaison delivers the approved API contracts (BFF endpoints or Supabase RPCs),
 * implement this interface and register it via `setAttendanceAdapter(...)` at app bootstrap.
 */
export interface AttendanceApiAdapter {
  readonly isConfigured: boolean
  readonly contractVersion: string

  /**
   * Fetch the authenticated employee's live attendance session + server time snapshot.
   * Provisional contract: GET current shift state, server check-in/expected checkout,
   * break/pause details, late login flags, gender_category, and action eligibility flags.
   */
  getMyLiveSession(): Promise<AttendanceSession>

  /**
   * Fetch a full attendance profile snapshot (live status, daily summary, timeline events,
   * weekly & monthly compliance counters) for the target employee.
   * Backend must enforce RBAC independently of frontend guards.
   */
  getEmployeeAttendanceSnapshot(
    employeeId: string,
    businessDate?: string,
  ): Promise<AttendanceProfileSnapshot>

  /**
   * Fetch monthly calendar records (1..12) for the target employee.
   * Backend must return authoritative daily statuses without requiring frontend precedence rules.
   */
  getEmployeeMonthlyCalendar(
    employeeId: string,
    year: number,
    month: number,
  ): Promise<MonthlyAttendanceCalendarResponse>

  /**
   * Perform Check In for the authenticated employee (server timestamp authoritative).
   */
  checkIn(): Promise<AttendanceActionResponse>

  /**
   * Start a scheduled break (morning | lunch | evening) for the authenticated employee.
   * Backend validates slot eligibility and gender_category for lunch.
   */
  startBreak(breakType: BreakType): Promise<AttendanceActionResponse>

  /**
   * Start an Authorized Pause with a validated non-empty reason.
   */
  startAuthorizedPause(request: AuthorizedPauseRequest): Promise<AttendanceActionResponse>

  /**
   * Explicit Resume / Re-Login from any active break or Authorized Pause.
   */
  resumeShift(): Promise<AttendanceActionResponse>

  /**
   * Perform Check Out for the authenticated employee.
   * Server returns confirmed net worked minutes and compliance status.
   */
  checkOut(options?: { confirmEarly?: boolean }): Promise<AttendanceActionResponse>
}

export const PENDING_ATTENDANCE_BACKEND_MESSAGE =
  'Attendance backend API is not yet connected. Live shift tracking and attendance records will activate once backend contracts are deployed.'

function createUnconfiguredError(): AttendanceModuleError {
  return new AttendanceModuleError(
    'BACKEND_NOT_CONFIGURED',
    PENDING_ATTENDANCE_BACKEND_MESSAGE,
  )
}

/**
 * Default adapter used until the live backend attendance API is connected.
 * Intentionally refuses to fabricate attendance data or timestamps.
 */
export const unconfiguredAttendanceAdapter: AttendanceApiAdapter = {
  isConfigured: false,
  contractVersion: 'provisional-v1-unconfigured',

  async getMyLiveSession() {
    throw createUnconfiguredError()
  },

  async getEmployeeAttendanceSnapshot() {
    throw createUnconfiguredError()
  },

  async getEmployeeMonthlyCalendar() {
    throw createUnconfiguredError()
  },

  async checkIn() {
    throw createUnconfiguredError()
  },

  async startBreak() {
    throw createUnconfiguredError()
  },

  async startAuthorizedPause() {
    throw createUnconfiguredError()
  },

  async resumeShift() {
    throw createUnconfiguredError()
  },

  async checkOut() {
    throw createUnconfiguredError()
  },
}

let activeAdapter: AttendanceApiAdapter =
  import.meta.env?.MODE === 'test'
    ? unconfiguredAttendanceAdapter
    : supabaseAttendanceAdapter

export function getAttendanceAdapter(): AttendanceApiAdapter {
  return activeAdapter
}

export function setAttendanceAdapter(adapter: AttendanceApiAdapter): void {
  activeAdapter = adapter
}

export function resetAttendanceAdapter(): void {
  activeAdapter = unconfiguredAttendanceAdapter
}

export function isAttendanceBackendConfigured(): boolean {
  return activeAdapter.isConfigured
}
