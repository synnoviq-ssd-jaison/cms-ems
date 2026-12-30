import { emitAuditEvent } from '@/lib/audit-email'
import { supabase } from '@/lib/supabase'
import { getCurrentAuthenticatedUser } from '@/modules/auth/services/auth.service'
import type { AttendanceApiAdapter } from '@/modules/attendance/services/attendance.adapter'
import {
  AttendanceModuleError,
  type ActiveBreakInfo,
  type AttendanceActionResponse,
  type AttendanceCalendarStatus,
  type AttendanceEvent,
  type AttendanceProfileSnapshot,
  type AttendanceSession,
  type AuthorizedPauseRequest,
  type BreakType,
  type GenderCategory,
  type MonthlyAttendanceCalendarResponse,
  type MonthlyCalendarRecord,
  type ServerTimeSnapshot,
  type ShiftState,
} from '@/modules/attendance/types/attendance.types'

interface DbAttendanceSessionRow {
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
}

interface DbAttendanceBreakRow {
  id: string
  session_id: string
  user_id: string
  break_type: 'morning' | 'lunch' | 'evening' | 'authorized_pause'
  reason: string | null
  started_at: string
  ended_at: string | null
  duration_mins: number
  is_over_break: boolean
}

function getIstDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function makeServerTime(): ServerTimeSnapshot {
  return {
    serverTimestampIso: new Date().toISOString(),
    timezone: 'Asia/Kolkata',
    capturedAtMonotonicMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
  }
}

function mapShiftState(
  session: DbAttendanceSessionRow | null,
  openBreak: DbAttendanceBreakRow | null,
): ShiftState {
  if (!session || !session.check_in_at || session.current_state === 'not_started') {
    return 'not_logged_in'
  }
  if (session.current_state === 'logged_out' || session.current_state === 'checked_out' || session.check_out_at) {
    return 'logged_out'
  }
  if (openBreak) {
    if (openBreak.break_type === 'morning') return 'morning_break'
    if (openBreak.break_type === 'lunch') return 'lunch_break'
    if (openBreak.break_type === 'evening') return 'evening_break'
    return 'authorized_pause'
  }
  if (session.current_state === 'paused') return 'authorized_pause'
  return 'active'
}

function mapCalendarStatus(
  dailyStatus: string | null | undefined,
  options?: { checkedInAt?: string | null; lateMins?: number | null },
): AttendanceCalendarStatus | null {
  if (dailyStatus === 'present') return 'present'
  if (dailyStatus === 'half_day') return 'half_day'
  if (dailyStatus === 'late_short_hours' || dailyStatus === 'short_hours' || dailyStatus === 'late') {
    return 'late_short_hours'
  }
  if (dailyStatus === 'absent') return 'uninformed_absence'
  if (dailyStatus === 'pending' && options?.checkedInAt) {
    return (options.lateMins ?? 0) > 0 ? 'late_short_hours' : 'present'
  }
  return null
}

export function buildSessionDto(
  employeeId: string,
  businessDate: string,
  genderCategory: GenderCategory | null,
  session: DbAttendanceSessionRow | null,
  breaks: DbAttendanceBreakRow[],
): AttendanceSession {
  const openBreak = breaks.find((b) => b.ended_at === null) ?? null
  const shiftState = mapShiftState(session, openBreak)
  const serverTime = makeServerTime()
  const totalBreakMinutes = breaks.reduce((sum, b) => sum + (b.duration_mins ?? 0), 0)

  const takenTypes = new Set(breaks.map((b) => b.break_type))
  const isActive = shiftState === 'active'
  const isBreakOrPause =
    shiftState === 'morning_break' ||
    shiftState === 'lunch_break' ||
    shiftState === 'evening_break' ||
    shiftState === 'authorized_pause'

  const scheduledMins =
    openBreak?.break_type === 'morning' || openBreak?.break_type === 'evening'
      ? 10
      : openBreak?.break_type === 'lunch'
        ? 30
        : null
  const activeBreak: ActiveBreakInfo | null = openBreak
    ? {
        breakType: openBreak.break_type,
        startedAt: openBreak.started_at,
        expectedEndAt:
          scheduledMins !== null
            ? new Date(Date.parse(openBreak.started_at) + scheduledMins * 60_000).toISOString()
            : null,
        scheduledDurationMinutes: scheduledMins,
        reason: openBreak.reason,
        isOverrun: openBreak.is_over_break,
        overrunMinutes: 0,
      }
    : null

  const lunchSlot =
    genderCategory === 'female'
      ? { start: '13:00', end: '13:30' }
      : { start: '12:30', end: '13:00' }

  const activeSegmentStartedAt =
    shiftState === 'active'
      ? (breaks
          .filter((b) => b.ended_at !== null)
          .sort((a, b) => (b.ended_at ?? '').localeCompare(a.ended_at ?? ''))[0]?.ended_at ??
        session?.check_in_at ??
        null)
      : null

  let netWorkedMinutes = session?.net_worked_mins ?? 0
  if (
    session?.check_in_at &&
    shiftState !== 'logged_out' &&
    !session.check_out_at
  ) {
    const checkInMs = Date.parse(session.check_in_at)
    const boundaryIso =
      shiftState === 'active'
        ? activeSegmentStartedAt
        : (openBreak?.started_at ?? null)
    const boundaryMs = boundaryIso ? Date.parse(boundaryIso) : NaN
    const completedBreakMs = breaks.reduce((sum, b) => {
      if (!b.ended_at) return sum
      const diff = Date.parse(b.ended_at) - Date.parse(b.started_at)
      return sum + (Number.isFinite(diff) && diff > 0 ? diff : 0)
    }, 0)

    if (Number.isFinite(checkInMs) && Number.isFinite(boundaryMs) && boundaryMs >= checkInMs) {
      netWorkedMinutes = Math.max(0, boundaryMs - checkInMs - completedBreakMs) / 60_000
    }
  }
  const targetMinutes = 490

  return {
    sessionId: session?.id ?? null,
    employeeId,
    businessDate,
    shiftState,
    checkInAt: session?.check_in_at ?? null,
    expectedCheckOutAt: session?.check_in_at
      ? new Date(Date.parse(session.check_in_at) + 540 * 60_000).toISOString()
      : null,
    checkOutAt: session?.check_out_at ?? null,
    activeSegmentStartedAt,
    activeBreak,
    netWorkedMinutes,
    totalBreakMinutes,
    targetMinutes,
    isLateLogin: (session?.late_mins ?? 0) > 0,
    lateByMinutes: session?.late_mins ?? 0,
    earlyCheckoutWarning: isActive && netWorkedMinutes < targetMinutes,
    genderCategory,
    eligibility: {
      canCheckIn: shiftState === 'not_logged_in',
      canCheckOut: isActive || isBreakOrPause,
      canResume: isBreakOrPause,
      canAuthorizedPause: isActive,
      morningBreak: {
        eligible: isActive && !takenTypes.has('morning'),
        slotStart: '11:20',
        slotEnd: '11:30',
        scheduledDurationMinutes: 10,
        alreadyTaken: takenTypes.has('morning'),
      },
      lunchBreak: {
        eligible: isActive && !takenTypes.has('lunch') && genderCategory !== null,
        reason: genderCategory === null ? 'Gender category required for lunch slot.' : null,
        slotStart: lunchSlot.start,
        slotEnd: lunchSlot.end,
        scheduledDurationMinutes: 30,
        alreadyTaken: takenTypes.has('lunch'),
      },
      eveningBreak: {
        eligible: isActive && !takenTypes.has('evening'),
        slotStart: '16:20',
        slotEnd: '16:30',
        scheduledDurationMinutes: 10,
        alreadyTaken: takenTypes.has('evening'),
      },
    },
    serverTime,
  }
}

async function fetchSessionAndBreaks(
  employeeId: string,
  workDate: string,
): Promise<{
  genderCategory: GenderCategory | null
  session: DbAttendanceSessionRow | null
  breaks: DbAttendanceBreakRow[]
}> {
  const [{ data: userRow }, { data: sessionRow }] = await Promise.all([
    supabase
      .from('users')
      .select('gender_category')
      .eq('id', employeeId)
      .maybeSingle(),
    supabase
      .from('attendance_sessions')
      .select('id, user_id, work_date, check_in_at, check_out_at, current_state, net_worked_mins, late_mins, over_break_mins, daily_status')
      .eq('user_id', employeeId)
      .eq('work_date', workDate)
      .maybeSingle(),
  ])

  const genderCategory =
    userRow?.gender_category === 'male' || userRow?.gender_category === 'female'
      ? userRow.gender_category
      : null

  const session = (sessionRow as DbAttendanceSessionRow | null) ?? null
  if (!session) {
    return { genderCategory, session: null, breaks: [] }
  }

  const { data: breakRows } = await supabase
    .from('attendance_breaks')
    .select('id, session_id, user_id, break_type, reason, started_at, ended_at, duration_mins, is_over_break')
    .eq('session_id', session.id)
    .order('started_at', { ascending: true })

  return {
    genderCategory,
    session,
    breaks: (breakRows as DbAttendanceBreakRow[] | null) ?? [],
  }
}

function buildEventsFromSession(
  employeeId: string,
  session: DbAttendanceSessionRow | null,
  breaks: DbAttendanceBreakRow[],
): AttendanceEvent[] {
  if (!session) return []
  const events: AttendanceEvent[] = []
  if (session.check_in_at) {
    events.push({
      id: `${session.id}-in`,
      sessionId: session.id,
      employeeId,
      eventType: 'login',
      occurredAt: session.check_in_at,
      reason: null,
      metadata: { isLate: session.late_mins > 0 },
    })
  }
  for (const brk of breaks) {
    const outType =
      brk.break_type === 'morning'
        ? 'morning_break_out'
        : brk.break_type === 'lunch'
          ? 'lunch_break_out'
          : brk.break_type === 'evening'
            ? 'evening_break_out'
            : 'authorized_pause'
    events.push({
      id: `${brk.id}-start`,
      sessionId: session.id,
      employeeId,
      eventType: outType,
      occurredAt: brk.started_at,
      reason: brk.reason,
    })
    if (brk.ended_at) {
      const inType =
        brk.break_type === 'morning'
          ? 'morning_break_in'
          : brk.break_type === 'lunch'
            ? 'lunch_break_in'
            : brk.break_type === 'evening'
              ? 'evening_break_in'
              : 'resume'
      events.push({
        id: `${brk.id}-end`,
        sessionId: session.id,
        employeeId,
        eventType: inType,
        occurredAt: brk.ended_at,
        reason: null,
        metadata: { isOverrun: brk.is_over_break },
      })
    }
  }
  if (session.check_out_at) {
    events.push({
      id: `${session.id}-out`,
      sessionId: session.id,
      employeeId,
      eventType: 'logout',
      occurredAt: session.check_out_at,
      reason: null,
    })
  }
  return events.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
}

async function getMyUserId(): Promise<string> {
  const auth = await getCurrentAuthenticatedUser()
  if (!auth?.user?.id) {
    throw new AttendanceModuleError('FORBIDDEN', 'Authenticated user session required.')
  }
  return auth.user.id
}

export const supabaseAttendanceAdapter: AttendanceApiAdapter = {
  isConfigured: true,
  contractVersion: 'supabase-rpc-v1',

  async getMyLiveSession(): Promise<AttendanceSession> {
    const userId = await getMyUserId()
    const todayIst = getIstDateString()
    const { genderCategory, session, breaks } = await fetchSessionAndBreaks(userId, todayIst)
    return buildSessionDto(userId, todayIst, genderCategory, session, breaks)
  },

  async getEmployeeAttendanceSnapshot(
    employeeId: string,
    businessDate?: string,
  ): Promise<AttendanceProfileSnapshot> {
    const targetDate = businessDate || getIstDateString()
    const { genderCategory, session, breaks } = await fetchSessionAndBreaks(employeeId, targetDate)
    const dto = buildSessionDto(employeeId, targetDate, genderCategory, session, breaks)
    const serverTime = dto.serverTime
    const netWorked = dto.netWorkedMinutes
    const target = 490
    const year = Number(targetDate.slice(0, 4))
    const month = Number(targetDate.slice(5, 7))
    const monthStart = `${targetDate.slice(0, 7)}-01`

    const { data: monthSessions } = await supabase
      .from('attendance_sessions')
      .select('work_date, net_worked_mins, late_mins, over_break_mins')
      .eq('user_id', employeeId)
      .gte('work_date', monthStart)
      .lte('work_date', targetDate)

    const rows = (monthSessions ?? []) as Array<{
      work_date: string
      net_worked_mins: number
      late_mins: number
      over_break_mins: number
    }>

    return {
      employeeId,
      session: dto,
      summary: {
        employeeId,
        businessDate: targetDate,
        netWorkedMinutes: netWorked,
        deficitMinutes: Math.max(0, target - netWorked),
        excessMinutes: Math.max(0, netWorked - target),
        targetMinutes: target,
        halfDayThresholdMinutes: 245,
        isLateLogin: dto.isLateLogin,
        lateByMinutes: dto.lateByMinutes,
        overBreakCount: breaks.filter((b) => b.is_over_break).length,
        totalBreakMinutes: dto.totalBreakMinutes,
        status: mapCalendarStatus(session?.daily_status, {
          checkedInAt: session?.check_in_at,
          lateMins: session?.late_mins,
        }),
        serverTime,
      },
      events: buildEventsFromSession(employeeId, session, breaks),
      compliance: {
        employeeId,
        weekly: {
          rangeStart: targetDate,
          rangeEnd: targetDate,
          lateLoginCount: rows.filter((r) => r.late_mins > 0).length,
          overBreakCount: rows.filter((r) => r.over_break_mins > 0).length,
          workedMinutes: rows.reduce((sum, r) => sum + (r.net_worked_mins ?? 0), 0),
          targetMinutes: target * 6,
        },
        monthly: {
          year,
          month,
          lateLoginCount: rows.filter((r) => r.late_mins > 0).length,
          overBreakCount: rows.filter((r) => r.over_break_mins > 0).length,
          workedMinutes: rows.reduce((sum, r) => sum + (r.net_worked_mins ?? 0), 0),
        },
        serverTime,
      },
      serverTime,
    }
  },

  async getEmployeeMonthlyCalendar(
    employeeId: string,
    year: number,
    month: number,
  ): Promise<MonthlyAttendanceCalendarResponse> {
    const mm = String(month).padStart(2, '0')
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
    const startDate = `${year}-${mm}-01`
    const endDate = `${year}-${mm}-${String(lastDay).padStart(2, '0')}`

    const [{ data: sessions }, { data: leaves }] = await Promise.all([
      supabase
        .from('attendance_sessions')
        .select('work_date, check_in_at, check_out_at, net_worked_mins, late_mins, over_break_mins, daily_status')
        .eq('user_id', employeeId)
        .gte('work_date', startDate)
        .lte('work_date', endDate),
      supabase
        .from('leaves')
        .select('start_date, end_date, paid_days, unpaid_days, payment_classification')
        .eq('user_id', employeeId)
        .eq('status', 'approved')
        .is('deleted_at', null)
        .lte('start_date', endDate)
        .gte('end_date', startDate),
    ])

    const records: MonthlyCalendarRecord[] = []
    for (const s of (sessions ?? []) as Array<{
      work_date: string
      check_in_at: string | null
      check_out_at: string | null
      net_worked_mins: number
      late_mins: number
      over_break_mins: number
      daily_status: string
    }>) {
      records.push({
        date: s.work_date,
        status: mapCalendarStatus(s.daily_status, {
          checkedInAt: s.check_in_at,
          lateMins: s.late_mins,
        }),
        netWorkedMinutes:
          s.check_out_at || s.net_worked_mins > 0 ? s.net_worked_mins : null,
        isLateLogin: s.late_mins > 0,
        overBreakCount: s.over_break_mins > 0 ? 1 : 0,
      })
    }

    const sessionDates = new Set(records.map((r) => r.date))
    for (const l of (leaves ?? []) as Array<{
      start_date: string
      end_date: string
      paid_days?: number
      payment_classification?: string | null
    }>) {
      const leaveStatus: AttendanceCalendarStatus =
        l.payment_classification === 'unpaid' || (l.paid_days ?? 0) === 0
          ? 'approved_unpaid_leave'
          : 'approved_paid_leave'
      const cur = new Date(`${l.start_date}T00:00:00Z`)
      const end = new Date(`${l.end_date}T00:00:00Z`)
      while (cur <= end) {
        const dStr = cur.toISOString().slice(0, 10)
        if (dStr >= startDate && dStr <= endDate && !sessionDates.has(dStr)) {
          records.push({
            date: dStr,
            status: leaveStatus,
            netWorkedMinutes: null,
          })
        }
        cur.setUTCDate(cur.getUTCDate() + 1)
      }
    }

    return {
      employeeId,
      year,
      month,
      records,
      serverTime: makeServerTime(),
    }
  },

  async checkIn(): Promise<AttendanceActionResponse> {
    const { data, error } = await supabase.rpc('attendance_check_in')
    if (error) {
      throw new AttendanceModuleError('INVALID_TRANSITION', error.message)
    }
    const row = (data as DbAttendanceSessionRow | null) ?? null
    let session: AttendanceSession
    if (row && row.user_id) {
      const { data: userRow } = await supabase
        .from('users')
        .select('gender_category')
        .eq('id', row.user_id)
        .maybeSingle()
      const genderCategory: GenderCategory | null =
        userRow?.gender_category === 'male' || userRow?.gender_category === 'female'
          ? userRow.gender_category
          : null
      session = buildSessionDto(
        row.user_id,
        row.work_date || getIstDateString(),
        genderCategory,
        row,
        [],
      )
    } else {
      session = await this.getMyLiveSession()
    }
    void emitAuditEvent({
      module: 'ATTENDANCE',
      eventType: 'CHECK_IN',
      subjectContext: session.businessDate,
      payload: { session_id: session.sessionId, late_mins: session.lateByMinutes },
    })
    return { session, event: null, serverTime: session.serverTime }
  },

  async startBreak(breakType: BreakType): Promise<AttendanceActionResponse> {
    const { error } = await supabase.rpc('attendance_start_break', {
      p_break_type: breakType,
    })
    if (error) {
      throw new AttendanceModuleError('INVALID_TRANSITION', error.message)
    }
    const session = await this.getMyLiveSession()
    void emitAuditEvent({
      module: 'ATTENDANCE',
      eventType: 'BREAK_STARTED',
      subjectContext: `${breakType} (${session.businessDate})`,
      payload: { session_id: session.sessionId, break_type: breakType },
    })
    return { session, event: null, serverTime: session.serverTime }
  },

  async startAuthorizedPause(request: AuthorizedPauseRequest): Promise<AttendanceActionResponse> {
    const { error } = await supabase.rpc('attendance_start_break', {
      p_break_type: 'authorized_pause',
      p_reason: request.reason,
    })
    if (error) {
      throw new AttendanceModuleError('INVALID_TRANSITION', error.message)
    }
    const session = await this.getMyLiveSession()
    void emitAuditEvent({
      module: 'ATTENDANCE',
      eventType: 'AUTHORIZED_PAUSE',
      subjectContext: session.businessDate,
      payload: { session_id: session.sessionId, reason: request.reason },
    })
    return { session, event: null, serverTime: session.serverTime }
  },

  async resumeShift(): Promise<AttendanceActionResponse> {
    const { error } = await supabase.rpc('attendance_resume_work')
    if (error) {
      throw new AttendanceModuleError('INVALID_TRANSITION', error.message)
    }
    const session = await this.getMyLiveSession()
    void emitAuditEvent({
      module: 'ATTENDANCE',
      eventType: 'WORK_RESUMED',
      subjectContext: session.businessDate,
      payload: { session_id: session.sessionId },
    })
    return { session, event: null, serverTime: session.serverTime }
  },

  async checkOut(): Promise<AttendanceActionResponse> {
    const { error } = await supabase.rpc('attendance_check_out')
    if (error) {
      throw new AttendanceModuleError('INVALID_TRANSITION', error.message)
    }
    const session = await this.getMyLiveSession()
    void emitAuditEvent({
      module: 'ATTENDANCE',
      eventType: 'CHECK_OUT',
      subjectContext: session.businessDate,
      payload: { session_id: session.sessionId, net_worked_mins: session.netWorkedMinutes },
    })
    return { session, event: null, serverTime: session.serverTime }
  },
}
