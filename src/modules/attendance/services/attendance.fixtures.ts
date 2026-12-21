/**
 * TEST-ONLY synthetic fixtures for attendance unit tests and adapter contract tests.
 * NEVER import this module into production UI components, hooks, or default services.
 */
import type {
  AttendanceActionEligibility,
  AttendanceEvent,
  AttendanceProfileSnapshot,
  AttendanceSession,
  ComplianceCounters,
  DailyAttendanceSummary,
  GenderCategory,
  MonthlyAttendanceCalendarResponse,
  ServerTimeSnapshot,
  ShiftState,
} from '@/modules/attendance/types/attendance.types'
import { OFFICIAL_ATTENDANCE_SCHEDULE } from '@/modules/attendance/constants/attendance.constants'

export function createFixtureServerTime(
  serverTimestampIso: string = '2026-12-21T06:00:00.000Z',
  capturedAtMonotonicMs: number = 1000,
): ServerTimeSnapshot {
  return {
    serverTimestampIso,
    timezone: OFFICIAL_ATTENDANCE_SCHEDULE.timezone,
    capturedAtMonotonicMs,
  }
}

export function createFixtureEligibility(
  shiftState: ShiftState,
  genderCategory: GenderCategory | null = 'male',
): AttendanceActionEligibility {
  const isActive = shiftState === 'active'
  const isBreakOrPause =
    shiftState === 'morning_break' ||
    shiftState === 'lunch_break' ||
    shiftState === 'evening_break' ||
    shiftState === 'authorized_pause'

  const lunchSlot =
    genderCategory === 'male'
      ? OFFICIAL_ATTENDANCE_SCHEDULE.lunchBreaks.male
      : genderCategory === 'female'
        ? OFFICIAL_ATTENDANCE_SCHEDULE.lunchBreaks.female
        : null

  return {
    canCheckIn: shiftState === 'not_logged_in',
    canCheckOut: isActive || isBreakOrPause,
    canResume: isBreakOrPause,
    canAuthorizedPause: isActive,
    morningBreak: {
      eligible: isActive,
      slotStart: OFFICIAL_ATTENDANCE_SCHEDULE.morningBreak.start,
      slotEnd: OFFICIAL_ATTENDANCE_SCHEDULE.morningBreak.end,
      scheduledDurationMinutes: OFFICIAL_ATTENDANCE_SCHEDULE.morningBreak.durationMinutes,
    },
    lunchBreak: {
      eligible: isActive && lunchSlot !== null,
      reason: lunchSlot === null ? 'Gender category not configured' : null,
      slotStart: lunchSlot?.start ?? null,
      slotEnd: lunchSlot?.end ?? null,
      scheduledDurationMinutes: lunchSlot?.durationMinutes ?? null,
    },
    eveningBreak: {
      eligible: isActive,
      slotStart: OFFICIAL_ATTENDANCE_SCHEDULE.eveningBreak.start,
      slotEnd: OFFICIAL_ATTENDANCE_SCHEDULE.eveningBreak.end,
      scheduledDurationMinutes: OFFICIAL_ATTENDANCE_SCHEDULE.eveningBreak.durationMinutes,
    },
  }
}

export function createFixtureSession(
  overrides: Partial<AttendanceSession> = {},
): AttendanceSession {
  const shiftState = overrides.shiftState ?? 'active'
  const genderCategory =
    overrides.genderCategory !== undefined ? overrides.genderCategory : 'male'
  const serverTime = overrides.serverTime ?? createFixtureServerTime()

  return {
    sessionId: 'sess-fixture-1',
    employeeId: 'emp-fixture-1',
    businessDate: '2026-12-21',
    shiftState,
    checkInAt: shiftState === 'not_logged_in' ? null : '2026-12-21T04:00:00.000Z', // 9:30 AM IST
    expectedCheckOutAt: shiftState === 'not_logged_in' ? null : '2026-12-21T13:00:00.000Z', // 6:30 PM IST
    checkOutAt: shiftState === 'logged_out' ? '2026-12-21T13:00:00.000Z' : null,
    activeSegmentStartedAt: shiftState === 'active' ? '2026-12-21T04:00:00.000Z' : null,
    activeBreak: null,
    netWorkedMinutes: 120,
    totalBreakMinutes: 0,
    targetMinutes: OFFICIAL_ATTENDANCE_SCHEDULE.standardDailyTargetMinutes,
    isLateLogin: false,
    lateByMinutes: 0,
    earlyCheckoutWarning: false,
    genderCategory,
    eligibility: overrides.eligibility ?? createFixtureEligibility(shiftState, genderCategory),
    serverTime,
    ...overrides,
  }
}

export function createFixtureEvents(): AttendanceEvent[] {
  return [
    {
      id: 'evt-1',
      sessionId: 'sess-fixture-1',
      employeeId: 'emp-fixture-1',
      eventType: 'login',
      occurredAt: '2026-12-21T04:00:00.000Z',
      reason: null,
    },
    {
      id: 'evt-2',
      sessionId: 'sess-fixture-1',
      employeeId: 'emp-fixture-1',
      eventType: 'morning_break_out',
      occurredAt: '2026-12-21T05:50:00.000Z',
      reason: null,
      metadata: { breakType: 'morning' },
    },
    {
      id: 'evt-3',
      sessionId: 'sess-fixture-1',
      employeeId: 'emp-fixture-1',
      eventType: 'morning_break_in',
      occurredAt: '2026-12-21T06:00:00.000Z',
      reason: null,
      metadata: { breakType: 'morning' },
    },
    {
      id: 'evt-4',
      sessionId: 'sess-fixture-1',
      employeeId: 'emp-fixture-1',
      eventType: 'authorized_pause',
      occurredAt: '2026-12-21T06:30:00.000Z',
      reason: 'Client escalation call',
    },
    {
      id: 'evt-5',
      sessionId: 'sess-fixture-1',
      employeeId: 'emp-fixture-1',
      eventType: 'resume',
      occurredAt: '2026-12-21T06:45:00.000Z',
      reason: null,
    },
  ]
}

export function createFixtureSummary(
  overrides: Partial<DailyAttendanceSummary> = {},
): DailyAttendanceSummary {
  return {
    employeeId: 'emp-fixture-1',
    businessDate: '2026-12-21',
    netWorkedMinutes: 120,
    deficitMinutes: 370,
    excessMinutes: 0,
    targetMinutes: OFFICIAL_ATTENDANCE_SCHEDULE.standardDailyTargetMinutes,
    halfDayThresholdMinutes: OFFICIAL_ATTENDANCE_SCHEDULE.halfDayThresholdMinutes,
    isLateLogin: false,
    lateByMinutes: 0,
    overBreakCount: 0,
    totalBreakMinutes: 10,
    status: 'present',
    serverTime: createFixtureServerTime(),
    ...overrides,
  }
}

export function createFixtureCompliance(
  overrides: Partial<ComplianceCounters> = {},
): ComplianceCounters {
  return {
    employeeId: 'emp-fixture-1',
    weekly: {
      rangeStart: '2026-12-21',
      rangeEnd: '2026-12-26',
      lateLoginCount: 1,
      overBreakCount: 0,
      workedMinutes: 120,
      targetMinutes: OFFICIAL_ATTENDANCE_SCHEDULE.standardWeeklyTargetMinutes,
    },
    monthly: {
      year: 2026,
      month: 12,
      lateLoginCount: 2,
      overBreakCount: 1,
      workedMinutes: 7350,
    },
    serverTime: createFixtureServerTime(),
    ...overrides,
  }
}

export function createFixtureProfileSnapshot(
  overrides: Partial<AttendanceProfileSnapshot> = {},
): AttendanceProfileSnapshot {
  const session = overrides.session ?? createFixtureSession()
  return {
    employeeId: session.employeeId,
    session,
    summary: overrides.summary ?? createFixtureSummary({ employeeId: session.employeeId }),
    events: overrides.events ?? createFixtureEvents(),
    compliance:
      overrides.compliance ?? createFixtureCompliance({ employeeId: session.employeeId }),
    serverTime: overrides.serverTime ?? session.serverTime,
  }
}

export function createFixtureMonthlyCalendar(
  overrides: Partial<MonthlyAttendanceCalendarResponse> = {},
): MonthlyAttendanceCalendarResponse {
  return {
    employeeId: 'emp-fixture-1',
    year: 2026,
    month: 12,
    records: [
      { date: '2026-12-01', status: 'present', netWorkedMinutes: 500 },
      { date: '2026-12-02', status: 'late_short_hours', netWorkedMinutes: 460, isLateLogin: true },
      { date: '2026-12-03', status: 'half_day', netWorkedMinutes: 210 },
      { date: '2026-12-04', status: 'approved_paid_leave', netWorkedMinutes: 0 },
      { date: '2026-12-05', status: 'approved_unpaid_leave', netWorkedMinutes: 0 },
      { date: '2026-12-07', status: 'uninformed_absence', netWorkedMinutes: 0 },
    ],
    serverTime: createFixtureServerTime('2026-12-21T06:00:00.000Z'),
    ...overrides,
  }
}
