import { getAttendanceAdapter } from '@/modules/attendance/services/attendance.adapter'
import {
  AttendanceModuleError,
  type AttendanceActionResponse,
  type AttendanceProfileSnapshot,
  type AttendanceSession,
  type BreakType,
  type GenderCategory,
  type MonthlyAttendanceCalendarResponse,
} from '@/modules/attendance/types/attendance.types'
import {
  canPerformAttendanceActions,
  canViewEmployeeAttendance,
  validatePauseReason,
} from '@/modules/attendance/utils/attendance.utils'
import type { UserProfile } from '@/modules/auth'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

function assertSelfActor(
  viewer: Pick<UserProfile, 'id' | 'is_active'> | null | undefined,
): void {
  if (!viewer || !viewer.is_active) {
    throw new AttendanceModuleError(
      'FORBIDDEN',
      'An active authenticated employee account is required for attendance actions.',
    )
  }
  if (!canPerformAttendanceActions(viewer, viewer.id)) {
    throw new AttendanceModuleError(
      'FORBIDDEN',
      'Attendance actions are restricted to the authenticated employee.',
    )
  }
}

export async function fetchMyAttendanceSession(
  viewer: Pick<UserProfile, 'id' | 'is_active'> | null | undefined,
): Promise<AttendanceSession> {
  assertSelfActor(viewer)
  return getAttendanceAdapter().getMyLiveSession()
}

export async function fetchEmployeeAttendanceSnapshot(
  viewer: Pick<UserProfile, 'id' | 'role' | 'email' | 'department'> | null | undefined,
  employee: Pick<EmployeeRecord, 'id' | 'email' | 'department'> | null | undefined,
  businessDate?: string,
): Promise<AttendanceProfileSnapshot> {
  if (!canViewEmployeeAttendance(viewer, employee) || !employee) {
    throw new AttendanceModuleError(
      'FORBIDDEN',
      'You do not have permission to view attendance records for this employee.',
    )
  }
  return getAttendanceAdapter().getEmployeeAttendanceSnapshot(employee.id, businessDate)
}

export async function fetchEmployeeMonthlyCalendar(
  viewer: Pick<UserProfile, 'id' | 'role' | 'email' | 'department'> | null | undefined,
  employee: Pick<EmployeeRecord, 'id' | 'email' | 'department'> | null | undefined,
  year: number,
  month: number,
): Promise<MonthlyAttendanceCalendarResponse> {
  if (!canViewEmployeeAttendance(viewer, employee) || !employee) {
    throw new AttendanceModuleError(
      'FORBIDDEN',
      'You do not have permission to view attendance calendar records for this employee.',
    )
  }
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new AttendanceModuleError('VALIDATION_ERROR', 'Invalid calendar year.')
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new AttendanceModuleError('VALIDATION_ERROR', 'Invalid calendar month.')
  }
  return getAttendanceAdapter().getEmployeeMonthlyCalendar(employee.id, year, month)
}

export async function performCheckIn(
  viewer: Pick<UserProfile, 'id' | 'is_active'> | null | undefined,
): Promise<AttendanceActionResponse> {
  assertSelfActor(viewer)
  return getAttendanceAdapter().checkIn()
}

export async function performStartBreak(
  viewer: Pick<UserProfile, 'id' | 'is_active'> | null | undefined,
  breakType: BreakType,
  genderCategory?: GenderCategory | null,
): Promise<AttendanceActionResponse> {
  assertSelfActor(viewer)
  if (
    breakType === 'lunch' &&
    genderCategory !== 'male' &&
    genderCategory !== 'female'
  ) {
    throw new AttendanceModuleError(
      'MISSING_GENDER_CATEGORY',
      'Gender category must be configured before starting a lunch break.',
    )
  }
  return getAttendanceAdapter().startBreak(breakType)
}

export async function performAuthorizedPause(
  viewer: Pick<UserProfile, 'id' | 'is_active'> | null | undefined,
  rawReason: string,
): Promise<AttendanceActionResponse> {
  assertSelfActor(viewer)
  const validation = validatePauseReason(rawReason)
  if (!validation.valid) {
    throw new AttendanceModuleError(
      'VALIDATION_ERROR',
      validation.error ?? 'A valid pause reason is required.',
    )
  }
  return getAttendanceAdapter().startAuthorizedPause({ reason: validation.reason })
}

export async function performResumeShift(
  viewer: Pick<UserProfile, 'id' | 'is_active'> | null | undefined,
): Promise<AttendanceActionResponse> {
  assertSelfActor(viewer)
  return getAttendanceAdapter().resumeShift()
}

export async function performCheckOut(
  viewer: Pick<UserProfile, 'id' | 'is_active'> | null | undefined,
  options?: { confirmEarly?: boolean },
): Promise<AttendanceActionResponse> {
  assertSelfActor(viewer)
  return getAttendanceAdapter().checkOut(options)
}
