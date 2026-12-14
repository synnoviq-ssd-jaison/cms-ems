import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  TimeLogsModuleError,
  calculateWorkingHourSummary,
  formatElapsedTime,
  getActiveTimer,
  startTimer,
  stopTimer,
  verifyTimeLog,
  type TimeLogRecord,
} from '@/modules/time-logs/services/time-logs.service'

const mockMaybeSingle = vi.fn()
const mockSingle = vi.fn()
const mockRpc = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({
      select: () => ({
        eq: () => ({
          not: () => ({
            is: () => ({
              is: () => ({
                maybeSingle: (...args: unknown[]) => mockMaybeSingle(...args),
              }),
            }),
          }),
        }),
      }),
      insert: () => ({
        select: () => ({
          single: (...args: unknown[]) => mockSingle(...args),
        }),
      }),
    }),
  },
}))

const activeLog: TimeLogRecord = {
  id: 'log-1',
  task_id: 'task-1',
  user_id: 'user-1',
  log_date: '2026-12-14',
  hours_spent: null,
  started_at: '2026-12-14T06:00:00Z',
  ended_at: null,
  is_billable: true,
  work_note: null,
  evidence_url: null,
  verified_by: null,
  verified_at: null,
  deleted_at: null,
  created_at: '2026-12-14T06:00:00Z',
  updated_at: '2026-12-14T06:00:00Z',
}

describe('time-logs module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockMaybeSingle.mockResolvedValue({ data: null, error: null })
    mockSingle.mockResolvedValue({ data: activeLog, error: null })
    mockRpc.mockResolvedValue({ error: null })
  })

  it('starts a timer and prevents duplicate active timers', async () => {
    const started = await startTimer('user-1', { task_id: 'task-1', is_billable: true })
    expect(started.id).toBe('log-1')

    mockMaybeSingle.mockResolvedValueOnce({ data: activeLog, error: null })
    await expect(
      startTimer('user-1', { task_id: 'task-1', is_billable: true }),
    ).rejects.toMatchObject({ code: 'ACTIVE_TIMER_EXISTS' })
  })

  it('restores active timer and formats elapsed time', async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: activeLog, error: null })
    const restored = await getActiveTimer('user-1')
    expect(restored?.id).toBe('log-1')

    const startMs = new Date('2026-12-14T06:00:00Z').getTime()
    expect(formatElapsedTime('2026-12-14T06:00:00Z', startMs + 3661_000)).toBe('01:01:01')
  })

  it('calls stop_my_timer and verify_time_log RPCs with exact parameters', async () => {
    await stopTimer('log-1')
    expect(mockRpc).toHaveBeenCalledWith('stop_my_timer', { log_id: 'log-1' })

    await verifyTimeLog('log-1')
    expect(mockRpc).toHaveBeenCalledWith('verify_time_log', { log_id: 'log-1' })

    mockRpc.mockResolvedValueOnce({ error: { message: 'Unauthorized' } })
    await expect(verifyTimeLog('log-1')).rejects.toBeInstanceOf(TimeLogsModuleError)
  })

  it('calculates daily, weekly, verified, and pending hours in Asia/Kolkata', () => {
    const now = new Date('2026-12-14T12:00:00+05:30')
    const logs: TimeLogRecord[] = [
      {
        ...activeLog,
        id: 'l-1',
        log_date: '2026-12-14',
        hours_spent: 3.5,
        ended_at: '2026-12-14T09:30:00Z',
        verified_at: '2026-12-14T10:00:00Z',
      },
      {
        ...activeLog,
        id: 'l-2',
        log_date: '2026-12-12',
        hours_spent: 4,
        ended_at: '2026-12-12T10:00:00Z',
        verified_at: null,
      },
      activeLog,
    ]

    expect(calculateWorkingHourSummary(logs, now)).toEqual({
      dailyHours: 3.5,
      weeklyHours: 7.5,
      totalRecordedHours: 7.5,
      verifiedHours: 3.5,
      pendingHours: 4,
    })
  })
})
