import { describe, expect, it } from 'vitest'
import {
  SYNNOVIQ_DEFAULT_SHIFT_CONFIG,
  type BackendAttendanceSessionRecord,
} from '@/modules/attendance/types/director-board.types'
import {
  mapBackendSessionToAttendanceRecord,
  resolveLunchSlotFromGender,
} from '@/modules/attendance/utils/attendance.adapter'
import {
  canAccessTeamAttendanceBoard,
  canViewEmployeeAttendance,
  resolveTeamAttendanceScope,
  scopeAttendanceRecords,
} from '@/modules/attendance/utils/attendance.permissions'
import {
  computeAttendanceSummary,
  computeLiveNetWorkedMinutes,
  filterAttendanceRecords,
} from '@/modules/attendance/utils/director-board.utils'

function makeSession(
  overrides: Partial<BackendAttendanceSessionRecord> = {},
): BackendAttendanceSessionRecord {
  return {
    id: 'sess-1',
    user_id: 'usr-1',
    employee_code: 'EMP-901',
    full_name: 'Test Employee',
    department: 'Engineering',
    gender_category: 'male',
    work_date: '2026-12-21',
    check_in_at: '2026-12-21T09:30:00+05:30',
    check_out_at: null,
    current_state: 'active',
    net_worked_mins: 180,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: null,
    active_break: null,
    ...overrides,
  }
}

describe('attendance permissions and scoping', () => {
  it('allows team board access for active director, system_manager, and dept_lead only', () => {
    expect(canAccessTeamAttendanceBoard({ id: '1', role: 'director', department: 'Ops', is_active: true })).toBe(true)
    expect(canAccessTeamAttendanceBoard({ id: '2', role: 'system_manager', department: 'Ops', is_active: true })).toBe(true)
    expect(canAccessTeamAttendanceBoard({ id: '3', role: 'dept_lead', department: 'Engineering', is_active: true })).toBe(true)
    expect(canAccessTeamAttendanceBoard({ id: '4', role: 'employee', department: 'Engineering', is_active: true })).toBe(false)
    expect(canAccessTeamAttendanceBoard({ id: '5', role: 'director', department: 'Ops', is_active: false })).toBe(false)
    expect(canAccessTeamAttendanceBoard(null)).toBe(false)
  })

  it('fails closed when a dept_lead has a missing department', () => {
    const scope = resolveTeamAttendanceScope({
      id: 'lead-1',
      role: 'dept_lead',
      department: '   ',
      is_active: true,
    })
    expect(scope).toEqual({ mode: 'none' })
    expect(
      canViewEmployeeAttendance(
        { id: 'lead-1', role: 'dept_lead', department: '', is_active: true },
        { id: 'emp-2', department: 'Engineering' },
      ),
    ).toBe(false)
  })

  it('enforces self-only access for employees and same-department access for dept_lead', () => {
    const employee = { id: 'emp-1', role: 'employee' as const, department: 'Design', is_active: true }
    expect(canViewEmployeeAttendance(employee, { id: 'emp-1', department: 'Design' })).toBe(true)
    expect(canViewEmployeeAttendance(employee, { id: 'emp-2', department: 'Design' })).toBe(false)

    const lead = { id: 'lead-1', role: 'dept_lead' as const, department: 'Design', is_active: true }
    expect(canViewEmployeeAttendance(lead, { id: 'emp-2', department: 'design' })).toBe(true)
    expect(canViewEmployeeAttendance(lead, { id: 'emp-3', department: 'Engineering' })).toBe(false)
    expect(canViewEmployeeAttendance(lead, { id: 'lead-1', department: '' })).toBe(true)
  })

  it('scopes records to department before KPI calculation', () => {
    const eng = mapBackendSessionToAttendanceRecord(makeSession({ user_id: 'u1', department: 'Engineering' }))
    const sales = mapBackendSessionToAttendanceRecord(makeSession({ user_id: 'u2', department: 'Sales' }))
    const scoped = scopeAttendanceRecords([eng, sales], { mode: 'department', department: 'Engineering' })
    expect(scoped).toHaveLength(1)
    expect(scoped[0].employee_id).toBe('u1')
    expect(computeAttendanceSummary(scoped).total_records).toBe(1)
  })
})

describe('attendance adapter, lunch slots, KPIs, and filters', () => {
  it('maps gender_category to confirmed lunch slots without guessing missing values', () => {
    expect(resolveLunchSlotFromGender('male')).toBe('12:30-13:00')
    expect(resolveLunchSlotFromGender('female')).toBe('13:00-13:30')
    expect(resolveLunchSlotFromGender(null)).toBeNull()
    expect(SYNNOVIQ_DEFAULT_SHIFT_CONFIG.net_work_target_mins).toBe(490)
  })

  it('maps missing sessions without fabricating session IDs and handles unspecified breaks safely', () => {
    const missing = mapBackendSessionToAttendanceRecord(
      makeSession({ id: null, current_state: 'not_logged_in', check_in_at: null }),
    )
    expect(missing.session_id).toBeNull()
    expect(missing.has_session).toBe(false)
    expect(missing.status).toBe('not_logged_in')
    expect(missing.break_history).toBeNull()

    const unspecifiedBreak = mapBackendSessionToAttendanceRecord(
      makeSession({ current_state: 'on_break', active_break: null }),
    )
    expect(unspecifiedBreak.status).toBe('on_break_unspecified')
  })

  it('keeps approved leave distinct from uninformed absence and supports overlapping delay flags', () => {
    const activeLate = mapBackendSessionToAttendanceRecord(
      makeSession({ user_id: 'u1', current_state: 'active', late_mins: 12 }),
    )
    const paidLeave = mapBackendSessionToAttendanceRecord(
      makeSession({
        id: null,
        user_id: 'u2',
        current_state: 'not_logged_in',
        check_in_at: null,
        daily_status: 'approved_paid_leave',
      }),
    )
    const uninformed = mapBackendSessionToAttendanceRecord(
      makeSession({
        id: null,
        user_id: 'u3',
        current_state: 'not_logged_in',
        check_in_at: null,
        daily_status: 'uninformed_absence',
      }),
    )

    const summary = computeAttendanceSummary([activeLate, paidLeave, uninformed])
    expect(summary.total_active).toBe(1)
    expect(summary.late_or_over_break_flagged).toBe(1)
    expect(summary.not_logged_in).toBe(2)
    expect(summary.approved_leave_count).toBe(1)
    expect(summary.uninformed_absence_count).toBe(1)

    const absentOnly = filterAttendanceRecords([activeLate, paidLeave, uninformed], {
      status: 'absent',
    })
    expect(absentOnly.map((r) => r.employee_id)).toEqual(['u3'])

    const lateOnly = filterAttendanceRecords([activeLate, paidLeave, uninformed], {
      status: 'late',
    })
    expect(lateOnly.map((r) => r.employee_id)).toEqual(['u1'])
  })

  it('never emits late_short_hours flags while shifts are still in progress', () => {
    const active = mapBackendSessionToAttendanceRecord(
      makeSession({ current_state: 'active', daily_status: 'late_short_hours' }),
    )
    expect(active.delay_flags.some((f) => f.type === 'late_short_hours')).toBe(false)
    expect(active.is_short_hours).toBeNull()

    const loggedOut = mapBackendSessionToAttendanceRecord(
      makeSession({ current_state: 'logged_out', daily_status: 'late_short_hours' }),
    )
    expect(loggedOut.delay_flags.some((f) => f.type === 'late_short_hours')).toBe(true)
  })

  it('computes live net worked minutes for active sessions minus completed and open breaks', () => {
    const checkInIso = '2026-12-24T05:59:00.000Z' // 11:29 AM IST
    const nowMs = new Date('2026-12-24T06:59:00.000Z').getTime() // 12:29 PM IST (60m elapsed)

    const activeNoBreak = mapBackendSessionToAttendanceRecord(
      makeSession({
        current_state: 'active',
        check_in_at: checkInIso,
        check_out_at: null,
        net_worked_mins: 0,
        active_break: null,
        attendance_breaks: [],
      }),
    )
    expect(computeLiveNetWorkedMinutes(activeNoBreak, nowMs)).toBe(60)

    const activeWithBreaks = mapBackendSessionToAttendanceRecord(
      makeSession({
        current_state: 'on_break',
        check_in_at: checkInIso,
        check_out_at: null,
        net_worked_mins: 0,
        active_break: {
          id: 'brk-open',
          break_type: 'lunch',
          reason: null,
          started_at: '2026-12-24T06:49:00.000Z', // 10m open
          ended_at: null,
          duration_mins: null,
          is_over_break: false,
        },
        attendance_breaks: [
          {
            id: 'brk-closed',
            break_type: 'morning',
            reason: null,
            started_at: '2026-12-24T06:10:00.000Z',
            ended_at: '2026-12-24T06:20:00.000Z', // 10m completed
            duration_mins: 10,
            is_over_break: false,
          },
          {
            id: 'brk-open',
            break_type: 'lunch',
            reason: null,
            started_at: '2026-12-24T06:49:00.000Z', // 10m open
            ended_at: null,
            duration_mins: null,
            is_over_break: false,
          },
        ],
      }),
    )
    expect(computeLiveNetWorkedMinutes(activeWithBreaks, nowMs)).toBe(40)

    const loggedOut = mapBackendSessionToAttendanceRecord(
      makeSession({
        current_state: 'logged_out',
        check_in_at: checkInIso,
        check_out_at: '2026-12-24T13:00:00.000Z',
        net_worked_mins: 410,
      }),
    )
    expect(computeLiveNetWorkedMinutes(loggedOut, nowMs)).toBe(410)
  })
})
