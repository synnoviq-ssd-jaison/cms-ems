import { supabase } from '@/lib/supabase'
import { getKolkataDateString } from '@/modules/crm/services/followups.service'
import type { StartTimerPayload } from '@/modules/time-logs/schemas/time-logs.schemas'

export interface TimeLogRecord {
  id: string
  task_id: string
  user_id: string
  log_date: string
  hours_spent: number | null
  started_at: string | null
  ended_at: string | null
  is_billable: boolean
  work_note: string | null
  evidence_url: string | null
  verified_by: string | null
  verified_at: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface TimeLogFilters {
  userId?: string
  taskId?: string
  fromDate?: string
  toDate?: string
  verification?: 'all' | 'verified' | 'pending'
}

export interface WorkingHourSummary {
  dailyHours: number
  weeklyHours: number
  totalRecordedHours: number
  verifiedHours: number
  pendingHours: number
}

export class TimeLogsModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'TimeLogsModuleError'
    this.code = code
  }
}

const TIME_LOG_COLUMNS =
  'id, task_id, user_id, log_date, hours_spent, started_at, ended_at, is_billable, work_note, evidence_url, verified_by, verified_at, deleted_at, created_at, updated_at'

export async function listTimeLogs(filters: TimeLogFilters = {}): Promise<TimeLogRecord[]> {
  let query = supabase
    .from('time_logs')
    .select(TIME_LOG_COLUMNS)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (filters.userId && filters.userId !== 'all') {
    query = query.eq('user_id', filters.userId)
  }
  if (filters.taskId && filters.taskId !== 'all') {
    query = query.eq('task_id', filters.taskId)
  }
  if (filters.fromDate) {
    query = query.gte('log_date', filters.fromDate)
  }
  if (filters.toDate) {
    query = query.lte('log_date', filters.toDate)
  }
  if (filters.verification === 'verified') {
    query = query.not('verified_at', 'is', null)
  } else if (filters.verification === 'pending') {
    query = query.is('verified_at', null)
  }

  const { data, error } = await query
  if (error) {
    throw new TimeLogsModuleError('FETCH_FAILED', error.message)
  }

  return (data ?? []) as TimeLogRecord[]
}

export async function getActiveTimer(userId: string): Promise<TimeLogRecord | null> {
  const { data, error } = await supabase
    .from('time_logs')
    .select(TIME_LOG_COLUMNS)
    .eq('user_id', userId)
    .not('started_at', 'is', null)
    .is('ended_at', null)
    .is('deleted_at', null)
    .maybeSingle()

  if (error) {
    throw new TimeLogsModuleError('FETCH_FAILED', error.message)
  }

  return (data as TimeLogRecord | null) ?? null
}

export async function startTimer(
  userId: string,
  input: StartTimerPayload,
): Promise<TimeLogRecord> {
  const existing = await getActiveTimer(userId)
  if (existing) {
    throw new TimeLogsModuleError(
      'ACTIVE_TIMER_EXISTS',
      'An active timer is already running. Stop it before starting a new one.',
    )
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc('start_my_timer', {
    p_task_id: input.task_id,
    p_is_billable: input.is_billable ?? true,
    p_work_note: input.work_note?.trim() || null,
  })

  if (!rpcError && rpcData) {
    return rpcData as TimeLogRecord
  }

  const rpcMissing =
    rpcError?.code === 'PGRST202' ||
    Boolean(rpcError?.message?.toLowerCase().includes('could not find the function')) ||
    (!rpcError && !rpcData)

  if (rpcError && !rpcMissing) {
    throw new TimeLogsModuleError('START_FAILED', rpcError.message)
  }

  const { data, error } = await supabase
    .from('time_logs')
    .insert({
      task_id: input.task_id,
      user_id: userId,
      started_at: new Date().toISOString(),
      is_billable: input.is_billable ?? true,
      work_note: input.work_note?.trim() || null,
    })
    .select(TIME_LOG_COLUMNS)
    .single()

  if (error || !data) {
    throw new TimeLogsModuleError('START_FAILED', error?.message ?? 'Failed to start timer.')
  }

  return data as TimeLogRecord
}

export async function stopTimer(logId: string): Promise<void> {
  const { error } = await supabase.rpc('stop_my_timer', {
    log_id: logId,
  })

  if (error) {
    throw new TimeLogsModuleError('STOP_FAILED', error.message)
  }
}

export async function verifyTimeLog(logId: string): Promise<void> {
  const { error } = await supabase.rpc('verify_time_log', {
    log_id: logId,
  })

  if (error) {
    throw new TimeLogsModuleError('VERIFY_FAILED', error.message)
  }
}

export function calculateWorkingHourSummary(
  logs: TimeLogRecord[],
  now: Date = new Date(),
): WorkingHourSummary {
  const todayStr = getKolkataDateString(now)
  const weekStartDate = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000)
  const weekStartStr = getKolkataDateString(weekStartDate)

  let dailyHours = 0
  let weeklyHours = 0
  let totalRecordedHours = 0
  let verifiedHours = 0
  let pendingHours = 0

  for (const log of logs) {
    if (!log.ended_at || log.hours_spent === null || log.deleted_at !== null) {
      continue
    }
    const hours = Number(log.hours_spent)
    if (!Number.isFinite(hours) || hours <= 0) {
      continue
    }

    totalRecordedHours += hours
    if (log.log_date === todayStr) {
      dailyHours += hours
    }
    if (log.log_date >= weekStartStr && log.log_date <= todayStr) {
      weeklyHours += hours
    }
    if (log.verified_at) {
      verifiedHours += hours
    } else {
      pendingHours += hours
    }
  }

  return {
    dailyHours: Number(dailyHours.toFixed(2)),
    weeklyHours: Number(weeklyHours.toFixed(2)),
    totalRecordedHours: Number(totalRecordedHours.toFixed(2)),
    verifiedHours: Number(verifiedHours.toFixed(2)),
    pendingHours: Number(pendingHours.toFixed(2)),
  }
}

export function formatElapsedTime(startedAt: string, nowMs: number = Date.now()): string {
  const startMs = new Date(startedAt).getTime()
  const diffSec = Math.max(0, Math.floor((nowMs - startMs) / 1000))
  const hours = Math.floor(diffSec / 3600)
  const minutes = Math.floor((diffSec % 3600) / 60)
  const seconds = diffSec % 60
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':')
}

export function formatHoursAsHoursMinutes(hours: number | null | undefined): string {
  const numeric = Number(hours ?? 0)
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return '0:00 hrs'
  }
  const totalMinutes = Math.max(0, Math.round(numeric * 60))
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${h}:${String(m).padStart(2, '0')} hrs`
}

export function formatTimeLogDuration(
  log: Pick<TimeLogRecord, 'started_at' | 'ended_at' | 'hours_spent'>,
): string {
  if (!log.ended_at) {
    return 'Running'
  }
  if (log.started_at && log.ended_at) {
    const startMs = new Date(log.started_at).getTime()
    const endMs = new Date(log.ended_at).getTime()
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      const totalMinutes = Math.max(0, Math.round((endMs - startMs) / 60_000))
      const h = Math.floor(totalMinutes / 60)
      const m = totalMinutes % 60
      return `${h}:${String(m).padStart(2, '0')} hrs`
    }
  }
  return formatHoursAsHoursMinutes(log.hours_spent)
}
