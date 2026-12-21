import {
  AttendanceModuleError,
  type AttendanceListResponse,
  type AttendanceSummaryResponse,
  type EmployeeAttendanceResponse,
} from '@/modules/attendance/types/director-board.types'
import {
  MOCK_ATTENDANCE_DATA_SOURCE,
  getMockBackendSessionsForDate,
  getMockBackendSessionsForEmployee,
  isMockAttendanceEnabled,
} from '@/modules/attendance/services/attendance.mock'
import { mapBackendSessionsToAttendanceRecords } from '@/modules/attendance/utils/attendance.adapter'
import {
  scopeAttendanceRecords,
  type AttendanceScope,
} from '@/modules/attendance/utils/attendance.permissions'
import {
  buildAttendanceDepartmentOptions,
  computeAttendanceSummary,
  isValidIstDateString,
} from '@/modules/attendance/utils/director-board.utils'

/**
 * Temporary read-only attendance service layer aligned to Jaison's confirmed
 * Phase 3–4 backend contract (`BackendAttendanceSessionRecord`).
 *
 * Confirmed future live-query contracts (integration seam):
 * - `listTeamAttendance` (future `fetchLiveAttendanceRoster(workDateIST)`):
 *   active `public.users` (excluding deleted/inactive) LEFT JOIN
 *   `public.attendance_sessions` for `work_date` LEFT JOIN open
 *   `public.attendance_breaks` (`ended_at IS NULL`). Users without a session
 *   map to `not_logged_in` with `id: null`; approved leaves are checked
 *   separately before assigning daily leave/absence status.
 * - `getEmployeeAttendance` (future `fetchEmployeeAttendanceHistory(userId, startDate, endDate)`):
 *   `public.attendance_sessions` filtered by `user_id` and inclusive `work_date`
 *   range, ordered by `work_date DESC`, including nested `attendance_breaks(*)`.
 *
 * - Applies `AttendanceScope` before returning records so KPI counts, filters,
 *   and tables never receive out-of-scope department rows.
 * - Never enables mock data automatically in production.
 * - Never falls back silently to mock data on API failure.
 * - Intentionally does not execute speculative Supabase joins, read RPCs,
 *   or attendance mutation RPCs (`attendance_check_in`, etc.).
 */

function assertValidIstDate(dateIst: string): string {
  const trimmed = dateIst.trim()
  if (!isValidIstDateString(trimmed)) {
    throw new AttendanceModuleError(
      'INVALID_DATE',
      `Invalid IST attendance date: "${dateIst}". Expected YYYY-MM-DD.`,
    )
  }
  return trimmed
}

function assertMockSourceAvailable(): void {
  if (!isMockAttendanceEnabled()) {
    throw new AttendanceModuleError(
      'BACKEND_UNAVAILABLE',
      'Live attendance backend is not yet connected. Demo data is disabled outside development.',
    )
  }
}

export async function listTeamAttendance(
  dateIst: string,
  scope: AttendanceScope = { mode: 'none' },
): Promise<AttendanceListResponse> {
  const validDate = assertValidIstDate(dateIst)
  if (scope.mode === 'none') {
    throw new AttendanceModuleError(
      'FORBIDDEN',
      'Attendance records are not authorized for your current role or department scope.',
    )
  }
  assertMockSourceAvailable()

  const backendSessions = getMockBackendSessionsForDate(validDate)
  const mappedRecords = mapBackendSessionsToAttendanceRecords(backendSessions)
  const scopedRecords = scopeAttendanceRecords(mappedRecords, scope)

  return {
    records: scopedRecords,
    attendance_date_ist: validDate,
    data_source: MOCK_ATTENDANCE_DATA_SOURCE,
    is_demo_data: true,
  }
}

export async function getAttendanceSummary(
  dateIst: string,
  scope: AttendanceScope = { mode: 'none' },
): Promise<AttendanceSummaryResponse> {
  const response = await listTeamAttendance(dateIst, scope)

  return {
    summary: computeAttendanceSummary(response.records),
    attendance_date_ist: response.attendance_date_ist,
    data_source: response.data_source,
    is_demo_data: response.is_demo_data,
  }
}

export interface EmployeeAttendanceQueryParams {
  startDate?: string
  endDate?: string
  scope?: AttendanceScope
  viewerId?: string | null
}

export async function getEmployeeAttendance(
  employeeId: string,
  options?: EmployeeAttendanceQueryParams,
): Promise<EmployeeAttendanceResponse> {
  if (options?.startDate) {
    assertValidIstDate(options.startDate)
  }
  if (options?.endDate) {
    assertValidIstDate(options.endDate)
  }
  assertMockSourceAvailable()

  const trimmedId = employeeId.trim()
  const isSelf = Boolean(options?.viewerId && options.viewerId === trimmedId)
  const scope = options?.scope ?? { mode: 'none' }

  if (!isSelf && scope.mode === 'none') {
    throw new AttendanceModuleError(
      'FORBIDDEN',
      'You are not authorized to view attendance records for this employee.',
    )
  }

  const backendSessions = getMockBackendSessionsForEmployee(trimmedId, {
    startDate: options?.startDate,
    endDate: options?.endDate,
  })
  const mappedRecords = mapBackendSessionsToAttendanceRecords(backendSessions)
    .sort((a, b) => b.attendance_date_ist.localeCompare(a.attendance_date_ist))
  const authorizedRecords = isSelf
    ? mappedRecords
    : scopeAttendanceRecords(mappedRecords, scope)

  return {
    employee_id: trimmedId,
    records: authorizedRecords,
    data_source: MOCK_ATTENDANCE_DATA_SOURCE,
    is_demo_data: true,
  }
}

export async function listAttendanceDepartments(
  dateIst: string,
  scope: AttendanceScope = { mode: 'none' },
): Promise<string[]> {
  const response = await listTeamAttendance(dateIst, scope)
  return buildAttendanceDepartmentOptions(response.records)
    .filter((option) => option.value !== 'all')
    .map((option) => option.value)
}
