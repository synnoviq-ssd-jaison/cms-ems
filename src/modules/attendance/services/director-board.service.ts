import { formatShortCode } from '@/lib/business-codes'
import { supabase } from '@/lib/supabase'
import {
  AttendanceModuleError,
  type AttendanceListResponse,
  type AttendanceSummaryResponse,
  type BackendActiveBreak,
  type BackendAttendanceCurrentState,
  type BackendAttendanceSessionRecord,
  type BackendBreakType,
  type BackendDailyStatus,
  type EmployeeAttendanceResponse,
  type GenderCategory,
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

function shouldUseMockMode(): boolean {
  return import.meta.env.VITE_USE_MOCK_ATTENDANCE === 'true' && isMockAttendanceEnabled()
}

function normalizeCurrentState(state: string | null | undefined): BackendAttendanceCurrentState {
  if (state === 'active' || state === 'working') return 'active'
  if (state === 'on_break') return 'on_break'
  if (state === 'paused') return 'paused'
  if (state === 'logged_out' || state === 'checked_out') return 'logged_out'
  return 'not_logged_in'
}

function normalizeDailyStatus(status: string | null | undefined): BackendDailyStatus | null {
  if (status === 'present') return 'present'
  if (status === 'half_day') return 'half_day'
  if (status === 'late_short_hours' || status === 'short_hours' || status === 'late') {
    return 'late_short_hours'
  }
  if (status === 'absent') return 'uninformed_absence'
  if (status === 'approved_paid_leave' || status === 'approved_unpaid_leave') return status
  return null
}

function normalizeGender(val: string | null | undefined): GenderCategory | null {
  return val === 'male' || val === 'female' ? val : null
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

  if (shouldUseMockMode()) {
    const backendSessions = getMockBackendSessionsForDate(validDate)
    const mappedRecords = mapBackendSessionsToAttendanceRecords(backendSessions)
    return {
      records: scopeAttendanceRecords(mappedRecords, scope),
      attendance_date_ist: validDate,
      data_source: MOCK_ATTENDANCE_DATA_SOURCE,
      is_demo_data: true,
    }
  }

  const [{ data: usersData, error: usersError }, { data: sessionsData, error: sessionsError }, { data: leavesData }] =
    await Promise.all([
      supabase
        .from('users')
        .select('id, full_name, department, gender_category, is_active')
        .eq('is_active', true)
        .order('full_name', { ascending: true }),
      supabase
        .from('attendance_sessions')
        .select('id, user_id, work_date, check_in_at, check_out_at, current_state, net_worked_mins, late_mins, over_break_mins, daily_status')
        .eq('work_date', validDate),
      supabase
        .from('leaves')
        .select('user_id, paid_days, payment_classification')
        .eq('status', 'approved')
        .is('deleted_at', null)
        .lte('start_date', validDate)
        .gte('end_date', validDate),
    ])

  if (usersError) {
    throw new AttendanceModuleError('BACKEND_UNAVAILABLE', usersError.message)
  }
  if (sessionsError) {
    throw new AttendanceModuleError('BACKEND_UNAVAILABLE', sessionsError.message)
  }

  const sessionRows = (sessionsData ?? []) as Array<{
    id: string
    user_id: string
    work_date: string
    check_in_at: string | null
    check_out_at: string | null
    current_state: string
    net_worked_mins: number
    late_mins: number
    over_break_mins: number
    daily_status: string
  }>

  const sessionIds = sessionRows.map((s) => s.id)
  const openBreakBySession = new Map<string, BackendActiveBreak>()
  const breaksBySession = new Map<string, BackendActiveBreak[]>()
  if (sessionIds.length > 0) {
    const { data: allBreaks } = await supabase
      .from('attendance_breaks')
      .select('id, session_id, break_type, reason, started_at, ended_at, duration_mins, is_over_break')
      .in('session_id', sessionIds)

    for (const brk of (allBreaks ?? []) as Array<{
      id: string
      session_id: string
      break_type: BackendBreakType
      reason: string | null
      started_at: string
      ended_at: string | null
      duration_mins: number | null
      is_over_break: boolean
    }>) {
      const mappedBreak: BackendActiveBreak = {
        id: brk.id,
        break_type: brk.break_type,
        reason: brk.reason,
        started_at: brk.started_at,
        ended_at: brk.ended_at,
        duration_mins: brk.duration_mins,
        is_over_break: Boolean(brk.is_over_break),
      }
      const list = breaksBySession.get(brk.session_id) ?? []
      list.push(mappedBreak)
      breaksBySession.set(brk.session_id, list)
      if (brk.ended_at === null) {
        openBreakBySession.set(brk.session_id, mappedBreak)
      }
    }
  }

  const sessionByUser = new Map(sessionRows.map((s) => [s.user_id, s]))
  const leaveByUser = new Map(
    ((leavesData ?? []) as Array<{
      user_id: string
      paid_days?: number
      payment_classification?: string | null
    }>).map((l) => [l.user_id, l]),
  )

  const backendSessions: BackendAttendanceSessionRecord[] = (
    (usersData ?? []) as Array<{
      id: string
      full_name: string
      department: string
      gender_category: string | null
    }>
  ).map((u) => {
    const s = sessionByUser.get(u.id)
    const leave = leaveByUser.get(u.id)
    const leaveStatus: BackendDailyStatus | null = leave
      ? leave.payment_classification === 'unpaid' || (leave.paid_days ?? 0) === 0
        ? 'approved_unpaid_leave'
        : 'approved_paid_leave'
      : null

    return {
      id: s?.id ?? null,
      user_id: u.id,
      employee_code: formatShortCode('EMP', u.id),
      full_name: u.full_name,
      department: u.department,
      gender_category: normalizeGender(u.gender_category),
      work_date: validDate,
      check_in_at: s?.check_in_at ?? null,
      check_out_at: s?.check_out_at ?? null,
      current_state: normalizeCurrentState(s?.current_state),
      net_worked_mins: s?.net_worked_mins ?? 0,
      late_mins: s?.late_mins ?? 0,
      over_break_mins: s?.over_break_mins ?? 0,
      daily_status: s ? normalizeDailyStatus(s.daily_status) : leaveStatus,
      active_break: s ? (openBreakBySession.get(s.id) ?? null) : null,
      attendance_breaks: s ? (breaksBySession.get(s.id) ?? []) : null,
    }
  })

  const mappedRecords = mapBackendSessionsToAttendanceRecords(backendSessions)
  const scopedRecords = scopeAttendanceRecords(mappedRecords, scope)

  return {
    records: scopedRecords,
    attendance_date_ist: validDate,
    data_source: 'supabase_live',
    is_demo_data: false,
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

  const trimmedId = employeeId.trim()
  const isSelf = Boolean(options?.viewerId && options.viewerId === trimmedId)
  const scope = options?.scope ?? { mode: 'none' }

  if (!isSelf && scope.mode === 'none') {
    throw new AttendanceModuleError(
      'FORBIDDEN',
      'You are not authorized to view attendance records for this employee.',
    )
  }

  if (shouldUseMockMode()) {
    const backendSessions = getMockBackendSessionsForEmployee(trimmedId, {
      startDate: options?.startDate,
      endDate: options?.endDate,
    })
    const mappedRecords = mapBackendSessionsToAttendanceRecords(backendSessions).sort((a, b) =>
      b.attendance_date_ist.localeCompare(a.attendance_date_ist),
    )
    return {
      employee_id: trimmedId,
      records: isSelf ? mappedRecords : scopeAttendanceRecords(mappedRecords, scope),
      data_source: MOCK_ATTENDANCE_DATA_SOURCE,
      is_demo_data: true,
    }
  }

  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('id, full_name, department, gender_category')
    .eq('id', trimmedId)
    .maybeSingle()

  if (userError || !userRow) {
    throw new AttendanceModuleError(
      'BACKEND_UNAVAILABLE',
      userError?.message ?? 'Employee record not found.',
    )
  }

  let query = supabase
    .from('attendance_sessions')
    .select('id, user_id, work_date, check_in_at, check_out_at, current_state, net_worked_mins, late_mins, over_break_mins, daily_status')
    .eq('user_id', trimmedId)
    .order('work_date', { ascending: false })

  if (options?.startDate) query = query.gte('work_date', options.startDate)
  if (options?.endDate) query = query.lte('work_date', options.endDate)

  const { data: sessionsData, error: sessionsError } = await query
  if (sessionsError) {
    throw new AttendanceModuleError('BACKEND_UNAVAILABLE', sessionsError.message)
  }

  const backendSessions: BackendAttendanceSessionRecord[] = (
    (sessionsData ?? []) as Array<{
      id: string
      user_id: string
      work_date: string
      check_in_at: string | null
      check_out_at: string | null
      current_state: string
      net_worked_mins: number
      late_mins: number
      over_break_mins: number
      daily_status: string
    }>
  ).map((s) => ({
    id: s.id,
    user_id: trimmedId,
    employee_code: formatShortCode('EMP', trimmedId),
    full_name: userRow.full_name,
    department: userRow.department,
    gender_category: normalizeGender(userRow.gender_category),
    work_date: s.work_date,
    check_in_at: s.check_in_at,
    check_out_at: s.check_out_at,
    current_state: normalizeCurrentState(s.current_state),
    net_worked_mins: s.net_worked_mins ?? 0,
    late_mins: s.late_mins ?? 0,
    over_break_mins: s.over_break_mins ?? 0,
    daily_status: normalizeDailyStatus(s.daily_status),
    active_break: null,
  }))

  const mappedRecords = mapBackendSessionsToAttendanceRecords(backendSessions)
  const authorizedRecords = isSelf ? mappedRecords : scopeAttendanceRecords(mappedRecords, scope)

  return {
    employee_id: trimmedId,
    records: authorizedRecords,
    data_source: 'supabase_live',
    is_demo_data: false,
  }
}

export async function listAttendanceDepartments(
  dateIst: string,
  scope: AttendanceScope = { mode: 'none' },
): Promise<string[]> {
  if (shouldUseMockMode()) {
    const response = await listTeamAttendance(dateIst, scope)
    return buildAttendanceDepartmentOptions(response.records)
      .filter((option) => option.value !== 'all')
      .map((option) => option.value)
  }

  const { data, error } = await supabase
    .from('users')
    .select('department')
    .eq('is_active', true)

  if (error) {
    throw new AttendanceModuleError('BACKEND_UNAVAILABLE', error.message)
  }

  return Array.from(
    new Set(
      ((data ?? []) as Array<{ department: string | null }>)
        .map((r) => r.department?.trim())
        .filter((d): d is string => Boolean(d)),
    ),
  ).sort()
}
