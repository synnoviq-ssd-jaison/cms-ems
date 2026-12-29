import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildSessionDto } from '@/modules/attendance/services/supabase-attendance.adapter'
import {
  CALENDAR_STATUS_LABELS,
  CALENDAR_STATUS_OPTIONS,
  MAX_PAUSE_REASON_LENGTH,
  OFFICIAL_ATTENDANCE_SCHEDULE,
  SHIFT_STATES,
  SHIFT_STATE_LABELS,
  buildMonthlyAttendanceCalendarGrid,
  canPerformAttendanceActions,
  canViewEmployeeAttendance,
  computeLiveWorkedSeconds,
  computeServerAnchoredElapsedSeconds,
  createServerTimeSnapshot,
  formatDurationHms,
  formatGenderCategoryLabel,
  formatKolkataTime,
  formatMinutesAsHoursMinutes,
  getCalendarStatusBadge,
  getDailyProgressPercentage,
  getDisplayBreakOverrun,
  getKolkataDateFromServerIso,
  getLunchBreakSlotForGender,
  getNextMonth,
  getPreviousMonth,
  getServerAnchoredNowMs,
  getShiftStateBadge,
  resolveAttendanceActionControls,
  shouldConfirmEarlyCheckout,
  validatePauseReason,
  type AttendanceApiAdapter,
  type ShiftState,
} from '@/modules/attendance'
import {
  resetAttendanceAdapter,
  setAttendanceAdapter,
  unconfiguredAttendanceAdapter,
} from '@/modules/attendance/services/attendance.adapter'
import {
  fetchEmployeeAttendanceSnapshot,
  fetchEmployeeMonthlyCalendar,
  fetchMyAttendanceSession,
  performAuthorizedPause,
  performCheckIn,
  performCheckOut,
  performResumeShift,
  performStartBreak,
} from '@/modules/attendance/services/attendance.service'
import {
  createFixtureEligibility,
  createFixtureMonthlyCalendar,
  createFixtureProfileSnapshot,
  createFixtureServerTime,
  createFixtureSession,
} from '@/modules/attendance/services/attendance.fixtures'
import { genderCategorySchema, updateEmployeeSchema } from '@/modules/users'
import { executeEmployeeEdit } from '@/modules/users/utils/employee-update'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

const selfUser = {
  id: 'emp-101',
  email: 'emp@example.test',
  full_name: 'Emp Self',
  role: 'employee' as const,
  is_active: true,
  department: 'Engineering',
  daily_capacity_hrs: 8,
}

const targetEmployee: EmployeeRecord = {
  id: 'emp-101',
  email: 'emp@example.test',
  full_name: 'Emp Self',
  role: 'employee',
  department: 'Engineering',
  daily_capacity_hrs: 8,
  is_active: true,
}

describe('attendance schedule, shift states, and badges', () => {
  it('defines the official Asia/Kolkata attendance schedule constants', () => {
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.timezone).toBe('Asia/Kolkata')
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.workingDays).toEqual([1, 2, 3, 4, 5, 6])
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.weeklyOffDay).toBe(0)
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.standardDailyTargetMinutes).toBe(490)
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.standardWeeklyTargetMinutes).toBe(2940)
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.halfDayThresholdMinutes).toBe(245)
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.morningBreak.start).toBe('11:20')
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.morningBreak.end).toBe('11:30')
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.eveningBreak.start).toBe('16:20')
    expect(OFFICIAL_ATTENDANCE_SCHEDULE.eveningBreak.end).toBe('16:30')
  })

  it('supports exactly all seven user-facing shift states with labels and badges', () => {
    expect(SHIFT_STATES).toHaveLength(7)
    expect(SHIFT_STATES).toEqual([
      'not_logged_in',
      'active',
      'morning_break',
      'lunch_break',
      'evening_break',
      'authorized_pause',
      'logged_out',
    ])

    const expectedLabels = [
      'Not Logged In',
      'Active / Working',
      'Morning Break',
      'Lunch Break',
      'Evening Break',
      'Authorized Pause',
      'Logged Out',
    ]
    expect(SHIFT_STATES.map((s) => SHIFT_STATE_LABELS[s])).toEqual(expectedLabels)

    for (const state of SHIFT_STATES) {
      const badge = getShiftStateBadge(state)
      expect(badge.label).toBe(SHIFT_STATE_LABELS[state])
      expect(badge.variant).toBeTruthy()
    }
  })

  it('supports exactly all six attendance calendar labels', () => {
    expect(CALENDAR_STATUS_OPTIONS).toHaveLength(6)
    expect(CALENDAR_STATUS_OPTIONS.map((s) => CALENDAR_STATUS_LABELS[s])).toEqual([
      'Present',
      'Late / Short Hours',
      'Half-Day',
      'Approved Paid Leave',
      'Approved Unpaid Leave',
      'Uninformed Absence',
    ])

    for (const status of CALENDAR_STATUS_OPTIONS) {
      expect(getCalendarStatusBadge(status).label).toBe(CALENDAR_STATUS_LABELS[status])
    }
  })
})

describe('gender-based lunch slots and missing gender handling', () => {
  it('maps Male and Female to their official lunch windows', () => {
    expect(getLunchBreakSlotForGender('male')).toEqual({
      start: '12:30',
      end: '13:00',
      durationMinutes: 30,
      label: '12:30 PM – 1:00 PM IST',
    })
    expect(getLunchBreakSlotForGender('female')).toEqual({
      start: '13:00',
      end: '13:30',
      durationMinutes: 30,
      label: '1:00 PM – 1:30 PM IST',
    })
  })

  it('handles missing gender_category explicitly without assigning a default', () => {
    expect(getLunchBreakSlotForGender(null)).toBeNull()
    expect(getLunchBreakSlotForGender(undefined)).toBeNull()
    expect(formatGenderCategoryLabel(null)).toBe('Not specified')
    expect(formatGenderCategoryLabel(undefined)).toBe('Not specified')
    expect(formatGenderCategoryLabel('male')).toBe('Male')
    expect(formatGenderCategoryLabel('female')).toBe('Female')

    const session = createFixtureSession({
      shiftState: 'active',
      genderCategory: null,
    })
    const controls = resolveAttendanceActionControls(session)
    expect(controls.lunchBreakEnabled).toBe(false)
    expect(controls.lunchBreakDisabledReason).toContain('Gender category is required')
  })

  it('validates optional gender_category schema and flags pending backend persistence on edit', async () => {
    expect(genderCategorySchema.safeParse('male').success).toBe(true)
    expect(genderCategorySchema.safeParse('female').success).toBe(true)
    expect(genderCategorySchema.safeParse(null).success).toBe(true)
    expect(genderCategorySchema.safeParse(undefined).success).toBe(true)
    expect(genderCategorySchema.safeParse('other').success).toBe(false)

    expect(
      updateEmployeeSchema.safeParse({
        full_name: 'Maya Lin',
        department: 'Engineering',
        daily_capacity_hrs: 8,
        is_active: true,
        gender_category: 'female',
      }).success,
    ).toBe(true)

    const updateProfileAndRole = vi.fn().mockResolvedValue(undefined)

    const genderOnlyOutcome = await executeEmployeeEdit({
      employee: targetEmployee,
      values: {
        full_name: targetEmployee.full_name,
        department: targetEmployee.department,
        daily_capacity_hrs: targetEmployee.daily_capacity_hrs,
        is_active: targetEmployee.is_active,
        gender_category: 'female',
      },
      nextRole: targetEmployee.role,
      updateProfileAndRole,
    })

    expect(genderOnlyOutcome).toMatchObject({
      status: 'updated',
      profileUpdated: true,
      roleUpdated: false,
    })
    expect(updateProfileAndRole).toHaveBeenCalledTimes(1)
    expect(updateProfileAndRole).toHaveBeenCalledWith(
      expect.objectContaining({
        id: targetEmployee.id,
        gender_category: 'female',
      }),
    )
    expect(updateProfileAndRole.mock.calls[0][0]).not.toHaveProperty('role')
  })
})

describe('action availability, pause validation, explicit resume, and checkout confirmation', () => {
  it('enforces exact button availability across all seven shift states', () => {
    const matrix: Record<
      ShiftState,
      {
        checkIn: boolean
        morning: boolean
        lunch: boolean
        evening: boolean
        pause: boolean
        resume: boolean
        checkOut: boolean
      }
    > = {
      not_logged_in: {
        checkIn: true,
        morning: false,
        lunch: false,
        evening: false,
        pause: false,
        resume: false,
        checkOut: false,
      },
      active: {
        checkIn: false,
        morning: true,
        lunch: true,
        evening: true,
        pause: true,
        resume: false,
        checkOut: true,
      },
      morning_break: {
        checkIn: false,
        morning: false,
        lunch: false,
        evening: false,
        pause: false,
        resume: true,
        checkOut: true,
      },
      lunch_break: {
        checkIn: false,
        morning: false,
        lunch: false,
        evening: false,
        pause: false,
        resume: true,
        checkOut: true,
      },
      evening_break: {
        checkIn: false,
        morning: false,
        lunch: false,
        evening: false,
        pause: false,
        resume: true,
        checkOut: true,
      },
      authorized_pause: {
        checkIn: false,
        morning: false,
        lunch: false,
        evening: false,
        pause: false,
        resume: true,
        checkOut: true,
      },
      logged_out: {
        checkIn: false,
        morning: false,
        lunch: false,
        evening: false,
        pause: false,
        resume: false,
        checkOut: false,
      },
    }

    for (const state of SHIFT_STATES) {
      const session = createFixtureSession({
        shiftState: state,
        genderCategory: 'female',
        eligibility: createFixtureEligibility(state, 'female'),
      })
      const controls = resolveAttendanceActionControls(session)
      expect({
        checkIn: controls.checkInEnabled,
        morning: controls.morningBreakEnabled,
        lunch: controls.lunchBreakEnabled,
        evening: controls.eveningBreakEnabled,
        pause: controls.authorizedPauseEnabled,
        resume: controls.resumeEnabled,
        checkOut: controls.checkOutEnabled,
      }).toEqual(matrix[state])
    }
  })

  it('disables all action controls while a mutation is pending', () => {
    const session = createFixtureSession({ shiftState: 'active' })
    const controls = resolveAttendanceActionControls(session, { isMutating: true })
    expect(controls.checkInEnabled).toBe(false)
    expect(controls.morningBreakEnabled).toBe(false)
    expect(controls.lunchBreakEnabled).toBe(false)
    expect(controls.eveningBreakEnabled).toBe(false)
    expect(controls.authorizedPauseEnabled).toBe(false)
    expect(controls.resumeEnabled).toBe(false)
    expect(controls.checkOutEnabled).toBe(false)
  })

  it('validates Authorized Pause reasons strictly', () => {
    expect(validatePauseReason('').valid).toBe(false)
    expect(validatePauseReason('    \n\t ').valid).toBe(false)
    expect(validatePauseReason('a'.repeat(MAX_PAUSE_REASON_LENGTH + 1)).valid).toBe(false)
    expect(validatePauseReason('  Client escalation call  ')).toEqual({
      valid: true,
      reason: 'Client escalation call',
      error: null,
    })
  })

  it('flags early checkout confirmation when server warns or net worked minutes < 490', () => {
    expect(
      shouldConfirmEarlyCheckout({
        earlyCheckoutWarning: false,
        netWorkedMinutes: 490,
        targetMinutes: 490,
      }),
    ).toEqual({ requiresConfirmation: false, reason: null })

    expect(
      shouldConfirmEarlyCheckout({
        earlyCheckoutWarning: false,
        netWorkedMinutes: 420,
        targetMinutes: 490,
      }).requiresConfirmation,
    ).toBe(true)

    expect(
      shouldConfirmEarlyCheckout({
        earlyCheckoutWarning: true,
        netWorkedMinutes: 495,
        targetMinutes: 490,
      }).requiresConfirmation,
    ).toBe(true)

    expect(
      shouldConfirmEarlyCheckout({
        earlyCheckoutWarning: true,
        netWorkedMinutes: 300,
        targetMinutes: 490,
      }).reason,
    ).toContain('Server indicates an early checkout')
  })
})

describe('server-anchored timing, daily progress, and break overrun display', () => {
  it('computes display elapsed time strictly from server snapshot + monotonic delta', () => {
    const snapshot = createServerTimeSnapshot(
      '2026-12-21T06:00:00.000Z',
      'Asia/Kolkata',
      10_000,
    )
    expect(getServerAnchoredNowMs(snapshot, 15_000)).toBe(
      Date.parse('2026-12-21T06:00:05.000Z'),
    )
    // Protects against negative monotonic delta
    expect(getServerAnchoredNowMs(snapshot, 5_000)).toBe(
      Date.parse('2026-12-21T06:00:00.000Z'),
    )

    const anchoredNow = getServerAnchoredNowMs(snapshot, 70_000)!
    expect(
      computeServerAnchoredElapsedSeconds('2026-12-21T05:59:00.000Z', anchoredNow),
    ).toBe(120)

    const activeSession = createFixtureSession({
      shiftState: 'active',
      netWorkedMinutes: 100,
      activeSegmentStartedAt: '2026-12-21T05:50:00.000Z',
    })
    expect(computeLiveWorkedSeconds(activeSession, anchoredNow)).toBe(100 * 60 + 660)

    const pausedSession = createFixtureSession({
      shiftState: 'morning_break',
      netWorkedMinutes: 100,
      activeSegmentStartedAt: '2026-12-21T05:50:00.000Z',
    })
    expect(computeLiveWorkedSeconds(pausedSession, anchoredNow)).toBe(100 * 60)
  })

  it('highlights break overruns without auto-resuming', () => {
    const nowMs = Date.parse('2026-12-21T06:05:00.000Z')
    const serverOverrun = getDisplayBreakOverrun(
      {
        breakType: 'morning',
        startedAt: '2026-12-21T05:50:00.000Z',
        expectedEndAt: '2026-12-21T06:00:00.000Z',
        scheduledDurationMinutes: 10,
        reason: null,
        isOverrun: true,
        overrunMinutes: 5,
      },
      nowMs,
    )
    expect(serverOverrun).toMatchObject({
      isOverrun: true,
      overrunSeconds: 300,
      elapsedSeconds: 900,
      source: 'server',
    })

    const displayOverrun = getDisplayBreakOverrun(
      {
        breakType: 'morning',
        startedAt: '2026-12-21T05:50:00.000Z',
        expectedEndAt: '2026-12-21T06:00:00.000Z',
        scheduledDurationMinutes: 10,
        reason: null,
        isOverrun: false,
        overrunMinutes: 0,
      },
      nowMs,
    )
    expect(displayOverrun).toMatchObject({
      isOverrun: true,
      overrunSeconds: 300,
      source: 'display_estimate',
    })
  })

  it('calculates daily target progress and formats IST durations/times cleanly', () => {
    expect(getDailyProgressPercentage(0, 490)).toBe(0)
    expect(getDailyProgressPercentage(245, 490)).toBe(50)
    expect(getDailyProgressPercentage(490, 490)).toBe(100)
    expect(getDailyProgressPercentage(600, 490)).toBe(100)
    expect(getDailyProgressPercentage(100, 0)).toBe(0)

    expect(formatDurationHms(3661)).toBe('01:01:01')
    expect(formatMinutesAsHoursMinutes(490)).toBe('8h 10m')
    expect(formatMinutesAsHoursMinutes(120)).toBe('2h')
    expect(formatMinutesAsHoursMinutes(45)).toBe('45m')
    expect(formatMinutesAsHoursMinutes(null)).toBe('—')
    expect(formatKolkataTime('2026-12-21T04:00:00.000Z')).toBe('9:30 AM')
    expect(getKolkataDateFromServerIso('2026-12-20T19:00:00.000Z')).toBe('2026-12-21')
  })
})

describe('monthly attendance calendar grid', () => {
  it('orders columns Monday to Sunday, marks Sunday as Weekly Off, and never marks future/missing as uninformed absence', () => {
    const calendar = createFixtureMonthlyCalendar({
      year: 2026,
      month: 12,
      records: [
        { date: '2026-12-01', status: 'present', netWorkedMinutes: 500 },
        { date: '2026-12-02', status: 'late_short_hours', netWorkedMinutes: 450 },
        { date: '2026-12-03', status: 'half_day', netWorkedMinutes: 200 },
        { date: '2026-12-04', status: 'approved_paid_leave', netWorkedMinutes: 0 },
        { date: '2026-12-05', status: 'approved_unpaid_leave', netWorkedMinutes: 0 },
        { date: '2026-12-07', status: 'uninformed_absence', netWorkedMinutes: 0 },
      ],
    })

    const grid = buildMonthlyAttendanceCalendarGrid({
      year: calendar.year,
      month: calendar.month,
      records: calendar.records,
      serverTodayDate: '2026-12-21',
    })

    expect(grid.length % 7).toBe(0)
    // Dec 1, 2026 is Tuesday -> Monday padding cell at index 0
    expect(grid[0].kind).toBe('padding')
    expect(grid[1].date).toBe('2026-12-01')
    expect(grid[1].status).toBe('present')

    // Every Sunday cell must be marked weekly_off
    const sundays = grid.filter((c) => c.isCurrentMonth && c.isSunday)
    expect(sundays.length).toBeGreaterThanOrEqual(4)
    expect(sundays.every((c) => c.kind === 'weekly_off')).toBe(true)

    // Missing past weekday (Dec 8, 2026) is `missing` with null status — NOT uninformed_absence
    const dec8 = grid.find((c) => c.date === '2026-12-08')
    expect(dec8?.kind).toBe('missing')
    expect(dec8?.status).toBeNull()

    // Future date (Dec 25, 2026) is `future` with null status — NOT uninformed_absence
    const dec25 = grid.find((c) => c.date === '2026-12-25')
    expect(dec25?.kind).toBe('future')
    expect(dec25?.status).toBeNull()

    // Today marker
    const dec21 = grid.find((c) => c.date === '2026-12-21')
    expect(dec21?.isToday).toBe(true)

    // Month rollover helpers
    expect(getPreviousMonth(2026, 1)).toEqual({ year: 2025, month: 12 })
    expect(getNextMonth(2026, 12)).toEqual({ year: 2027, month: 1 })
  })
})

describe('role-based access and adapter service boundary', () => {
  beforeEach(() => {
    resetAttendanceAdapter()
  })

  it('enforces self, director, system_manager, and same-dept lead visibility while keeping actions self-only', () => {
    expect(canViewEmployeeAttendance(selfUser, targetEmployee)).toBe(true)
    expect(
      canViewEmployeeAttendance(
        { id: 'dir-1', role: 'director', email: 'd@example.test', department: 'Ops' },
        targetEmployee,
      ),
    ).toBe(true)
    expect(
      canViewEmployeeAttendance(
        { id: 'sys-1', role: 'system_manager', email: 's@example.test', department: 'Ops' },
        targetEmployee,
      ),
    ).toBe(true)
    expect(
      canViewEmployeeAttendance(
        { id: 'lead-1', role: 'dept_lead', email: 'l@example.test', department: 'Engineering' },
        targetEmployee,
      ),
    ).toBe(true)
    expect(
      canViewEmployeeAttendance(
        { id: 'lead-2', role: 'dept_lead', email: 'l2@example.test', department: 'Design' },
        targetEmployee,
      ),
    ).toBe(false)
    expect(
      canViewEmployeeAttendance(
        { id: 'emp-2', role: 'employee', email: 'other@example.test', department: 'Engineering' },
        targetEmployee,
      ),
    ).toBe(false)
    expect(canViewEmployeeAttendance(null, targetEmployee)).toBe(false)

    // Actions strictly self-only and active account required
    expect(canPerformAttendanceActions(selfUser, 'emp-101')).toBe(true)
    expect(canPerformAttendanceActions(selfUser, 'emp-999')).toBe(false)
    expect(canPerformAttendanceActions({ ...selfUser, is_active: false }, 'emp-101')).toBe(false)
    expect(canPerformAttendanceActions(null, 'emp-101')).toBe(false)
  })

  it('defaults to unconfigured adapter and throws BACKEND_NOT_CONFIGURED instead of returning fake data', async () => {
    expect(unconfiguredAttendanceAdapter.isConfigured).toBe(false)
    await expect(fetchMyAttendanceSession(selfUser)).rejects.toMatchObject({
      code: 'BACKEND_NOT_CONFIGURED',
    })
    await expect(
      fetchEmployeeAttendanceSnapshot(selfUser, targetEmployee),
    ).rejects.toMatchObject({ code: 'BACKEND_NOT_CONFIGURED' })
    await expect(
      fetchEmployeeMonthlyCalendar(selfUser, targetEmployee, 2026, 12),
    ).rejects.toMatchObject({ code: 'BACKEND_NOT_CONFIGURED' })
    await expect(performCheckIn(selfUser)).rejects.toMatchObject({
      code: 'BACKEND_NOT_CONFIGURED',
    })
    await expect(performStartBreak(selfUser, 'morning')).rejects.toMatchObject({
      code: 'BACKEND_NOT_CONFIGURED',
    })
    await expect(performAuthorizedPause(selfUser, 'Valid reason')).rejects.toMatchObject({
      code: 'BACKEND_NOT_CONFIGURED',
    })
    await expect(performResumeShift(selfUser)).rejects.toMatchObject({
      code: 'BACKEND_NOT_CONFIGURED',
    })
    await expect(performCheckOut(selfUser)).rejects.toMatchObject({
      code: 'BACKEND_NOT_CONFIGURED',
    })
  })

  it('validates RBAC, gender, and pause reasons before delegating to a configured adapter', async () => {
    const fixtureSession = createFixtureSession()
    const fixtureSnapshot = createFixtureProfileSnapshot()
    const fixtureCalendar = createFixtureMonthlyCalendar()

    const mockAdapter: AttendanceApiAdapter = {
      isConfigured: true,
      contractVersion: 'test-adapter-v1',
      getMyLiveSession: vi.fn().mockResolvedValue(fixtureSession),
      getEmployeeAttendanceSnapshot: vi.fn().mockResolvedValue(fixtureSnapshot),
      getEmployeeMonthlyCalendar: vi.fn().mockResolvedValue(fixtureCalendar),
      checkIn: vi.fn().mockResolvedValue({
        session: fixtureSession,
        event: null,
        serverTime: createFixtureServerTime(),
      }),
      startBreak: vi.fn().mockResolvedValue({
        session: { ...fixtureSession, shiftState: 'lunch_break' },
        event: null,
        serverTime: createFixtureServerTime(),
      }),
      startAuthorizedPause: vi.fn().mockResolvedValue({
        session: { ...fixtureSession, shiftState: 'authorized_pause' },
        event: null,
        serverTime: createFixtureServerTime(),
      }),
      resumeShift: vi.fn().mockResolvedValue({
        session: { ...fixtureSession, shiftState: 'active' },
        event: null,
        serverTime: createFixtureServerTime(),
      }),
      checkOut: vi.fn().mockResolvedValue({
        session: { ...fixtureSession, shiftState: 'logged_out' },
        event: null,
        serverTime: createFixtureServerTime(),
      }),
    }

    setAttendanceAdapter(mockAdapter)

    // Forbidden viewer blocked before calling adapter
    await expect(
      fetchEmployeeAttendanceSnapshot(
        { id: 'emp-other', role: 'employee', email: 'o@example.test', department: 'Engineering' },
        targetEmployee,
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(mockAdapter.getEmployeeAttendanceSnapshot).not.toHaveBeenCalled()

    // Missing gender blocks lunch break start
    await expect(performStartBreak(selfUser, 'lunch', null)).rejects.toMatchObject({
      code: 'MISSING_GENDER_CATEGORY',
    })
    expect(mockAdapter.startBreak).not.toHaveBeenCalled()

    // Blank pause reason rejected before calling adapter
    await expect(performAuthorizedPause(selfUser, '   ')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    expect(mockAdapter.startAuthorizedPause).not.toHaveBeenCalled()

    // Valid calls succeed through adapter
    expect(await fetchMyAttendanceSession(selfUser)).toEqual(fixtureSession)
    expect(await fetchEmployeeAttendanceSnapshot(selfUser, targetEmployee)).toEqual(
      fixtureSnapshot,
    )
    expect(await fetchEmployeeMonthlyCalendar(selfUser, targetEmployee, 2026, 12)).toEqual(
      fixtureCalendar,
    )
    expect((await performStartBreak(selfUser, 'lunch', 'female')).session.shiftState).toBe(
      'lunch_break',
    )
    expect((await performAuthorizedPause(selfUser, '  Doctor visit  ')).session.shiftState).toBe(
      'authorized_pause',
    )
    expect(mockAdapter.startAuthorizedPause).toHaveBeenCalledWith({ reason: 'Doctor visit' })
    expect((await performResumeShift(selfUser)).session.shiftState).toBe('active')
    expect((await performCheckOut(selfUser, { confirmEarly: true })).session.shiftState).toBe(
      'logged_out',
    )
  })

  it('preserves accumulated worked time across break and resume (survives page refresh)', () => {
    const checkInIso = '2026-12-21T09:30:00+05:30'
    const breakStartIso = '2026-12-21T10:00:00+05:30'
    const breakEndIso = '2026-12-21T10:10:00+05:30'

    const sessionRow = {
      id: 'sess-resume-1',
      user_id: 'emp-1',
      work_date: '2026-12-21',
      check_in_at: checkInIso,
      check_out_at: null,
      current_state: 'active',
      net_worked_mins: 0,
      late_mins: 0,
      over_break_mins: 0,
      daily_status: 'pending',
    }

    const completedBreak = {
      id: 'brk-1',
      session_id: 'sess-resume-1',
      user_id: 'emp-1',
      break_type: 'morning' as const,
      reason: null,
      started_at: breakStartIso,
      ended_at: breakEndIso,
      duration_mins: 10,
      is_over_break: false,
    }

    const dtoAfterResume = buildSessionDto('emp-1', '2026-12-21', 'male', sessionRow, [
      completedBreak,
    ])

    expect(dtoAfterResume.shiftState).toBe('active')
    expect(dtoAfterResume.netWorkedMinutes).toBe(30)
    expect(dtoAfterResume.activeSegmentStartedAt).toBe(breakEndIso)

    // Immediately upon resume (10:10:00 IST): timer starts at 30:00 (1800s), not 00:00
    expect(computeLiveWorkedSeconds(dtoAfterResume, Date.parse(breakEndIso))).toBe(1800)

    // After simulated browser refresh 5 minutes later (10:15:00 IST): timer shows 35:00 (2100s)
    const refreshedDto = buildSessionDto('emp-1', '2026-12-21', 'male', sessionRow, [
      completedBreak,
    ])
    expect(
      computeLiveWorkedSeconds(refreshedDto, Date.parse('2026-12-21T10:15:00+05:30')),
    ).toBe(2100)
  })
})
