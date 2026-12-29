import { beforeEach, describe, expect, it, vi } from 'vitest'
import leaveDecisionDialogSource from '@/modules/leaves/components/LeaveDecisionDialog.tsx?raw'
import {
  LeavesModuleError,
  archiveLeaveRequest,
  createLeaveRequest,
  getLeaveById,
  reviewLeaveRequest,
  reviewLeaveWithPolicy,
  type LeaveRecord,
} from '@/modules/leaves/services/leaves.service'
import {
  canReviewLeaveRequest,
  filterApprovalsQueue,
} from '@/modules/leaves/utils/leave-helpers'
import {
  startTimerSchema,
  stopTimerSchema,
  verifyTimeLogSchema,
} from '@/modules/time-logs/schemas/time-logs.schemas'
import {
  TimeLogsModuleError,
  calculateWorkingHourSummary,
  formatElapsedTime,
  listTimeLogs,
  stopTimer,
  type TimeLogRecord,
} from '@/modules/time-logs/services/time-logs.service'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

const mockLeaveSingle = vi.fn()
const mockLeaveLimit = vi.fn()
const mockLeaveInsertSingle = vi.fn()
const mockLeaveUpdateEq = vi.fn()
const mockTimeLogsOrder = vi.fn()
const mockRpc = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (table: string) => {
      if (table === 'time_logs') {
        return {
          select: () => ({
            is: () => ({
              order: (...args: unknown[]) => mockTimeLogsOrder(...args),
            }),
          }),
        }
      }
      return {
        select: () => ({
          eq: () => ({
            is: () => ({
              single: (...args: unknown[]) => mockLeaveSingle(...args),
            }),
            in: () => ({
              is: () => ({
                lte: () => ({
                  gte: () => ({
                    limit: (...args: unknown[]) => mockLeaveLimit(...args),
                  }),
                }),
              }),
            }),
          }),
        }),
        insert: () => ({
          select: () => ({
            single: (...args: unknown[]) => mockLeaveInsertSingle(...args),
          }),
        }),
        update: () => ({
          eq: (...args: unknown[]) => mockLeaveUpdateEq(...args),
        }),
      }
    },
  },
}))

const sampleLeave: LeaveRecord = {
  id: '550e8400-e29b-41d4-a716-446655440099',
  user_id: 'emp-1',
  start_date: '2026-12-20',
  end_date: '2026-12-21',
  leave_type: 'annual',
  status: 'pending',
  approved_by: null,
  deleted_at: null,
  created_at: '2026-12-10T00:00:00Z',
  updated_at: '2026-12-10T00:00:00Z',
}

describe('EMS QA - leaves & time-logs edge and error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockLeaveSingle.mockResolvedValue({ data: sampleLeave, error: null })
    mockLeaveLimit.mockResolvedValue({ data: [], error: null })
    mockLeaveInsertSingle.mockResolvedValue({ data: sampleLeave, error: null })
    mockLeaveUpdateEq.mockResolvedValue({ error: null })
    mockTimeLogsOrder.mockResolvedValue({ data: [], error: null })
    mockRpc.mockResolvedValue({ error: null })
  })

  it('handles getLeaveById, create overlap check failures, review failures, and archive errors', async () => {
    const found = await getLeaveById(sampleLeave.id)
    expect(found.id).toBe(sampleLeave.id)

    mockLeaveSingle.mockResolvedValueOnce({ data: null, error: { message: 'Missing row' } })
    await expect(getLeaveById('missing')).rejects.toThrow(LeavesModuleError)

    mockLeaveSingle.mockResolvedValueOnce({ data: null, error: { message: 'Missing row' } })
    await expect(getLeaveById('missing')).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: 'Missing row',
    })

    mockLeaveLimit.mockResolvedValueOnce({ data: null, error: { message: 'Overlap check failed' } })
    await expect(
      createLeaveRequest('emp-1', {
        start_date: '2026-12-20',
        end_date: '2026-12-21',
        leave_type: 'annual',
      }),
    ).rejects.toMatchObject({ code: 'CHECK_FAILED' })

    mockLeaveInsertSingle.mockResolvedValueOnce({ data: null, error: { message: 'RLS violation' } })
    await expect(
      createLeaveRequest('emp-1', {
        start_date: '2026-12-20',
        end_date: '2026-12-21',
        leave_type: 'annual',
      }),
    ).rejects.toMatchObject({ code: 'CREATE_FAILED', message: 'RLS violation' })

    mockRpc.mockResolvedValueOnce({ error: { message: 'Leave already reviewed' } })
    await expect(
      reviewLeaveRequest({ leave_id: sampleLeave.id, decision: 'approved' }),
    ).rejects.toMatchObject({ code: 'REVIEW_FAILED', message: 'Leave already reviewed' })

    mockLeaveUpdateEq.mockResolvedValueOnce({ error: { message: 'Archive denied' } })
    await expect(archiveLeaveRequest(sampleLeave.id)).rejects.toMatchObject({
      code: 'ARCHIVE_FAILED',
      message: 'Archive denied',
    })
  })

  it('rejects review permissions when viewer department is blank, employee is missing, or leave is deleted', () => {
    const employeesMap = new Map<string, EmployeeRecord>([
      [
        'emp-1',
        {
          id: 'emp-1',
          email: 'emp1@example.test',
          full_name: 'Emp One',
          role: 'employee',
          department: 'Engineering',
          daily_capacity_hrs: 8,
          is_active: true,
        },
      ],
    ])

    expect(
      canReviewLeaveRequest(
        { id: 'lead-blank', role: 'dept_lead', department: '   ' },
        sampleLeave,
        employeesMap.get('emp-1'),
      ),
    ).toBe(false)

    expect(
      canReviewLeaveRequest(
        { id: 'lead-eng', role: 'dept_lead', department: 'Engineering' },
        sampleLeave,
        undefined,
      ),
    ).toBe(false)

    expect(
      canReviewLeaveRequest(
        { id: 'dir-1', role: 'director', department: 'Ops' },
        { ...sampleLeave, deleted_at: '2026-12-11T00:00:00Z' },
        employeesMap.get('emp-1'),
      ),
    ).toBe(false)

    expect(
      filterApprovalsQueue(
        [sampleLeave],
        employeesMap,
        { id: 'lead-blank', role: 'dept_lead', department: '' },
        {
          searchQuery: '',
          department: 'all',
          leaveType: 'all',
          status: 'pending',
          dateFrom: '',
          dateTo: '',
        },
      ),
    ).toEqual([])
  })

  it('validates time-log schemas and handles service errors and elapsed/summary edge cases', async () => {
    const validUuid = '550e8400-e29b-41d4-a716-446655440001'
    expect(startTimerSchema.safeParse({ task_id: validUuid }).success).toBe(true)
    expect(startTimerSchema.safeParse({ task_id: 'not-a-uuid' }).success).toBe(false)
    expect(
      startTimerSchema.safeParse({
        task_id: validUuid,
        work_note: 'x'.repeat(501),
      }).success,
    ).toBe(false)
    expect(stopTimerSchema.safeParse({ log_id: validUuid }).success).toBe(true)
    expect(verifyTimeLogSchema.safeParse({ log_id: 'bad' }).success).toBe(false)

    mockTimeLogsOrder.mockResolvedValueOnce({ data: null, error: { message: 'Logs unavailable' } })
    await expect(listTimeLogs()).rejects.toBeInstanceOf(TimeLogsModuleError)

    mockRpc.mockResolvedValueOnce({ error: { message: 'Timer already stopped' } })
    await expect(stopTimer(validUuid)).rejects.toMatchObject({
      code: 'STOP_FAILED',
      message: 'Timer already stopped',
    })

    const startMs = new Date('2026-12-14T10:00:00Z').getTime()
    expect(formatElapsedTime('2026-12-14T10:00:00Z', startMs - 5000)).toBe('00:00:00')

    const now = new Date('2026-12-14T15:00:00+05:30')
    const edgeLogs = [
      {
        id: 'deleted-log',
        task_id: validUuid,
        user_id: 'u-1',
        log_date: '2026-12-14',
        hours_spent: 5,
        started_at: '2026-12-14T04:00:00Z',
        ended_at: '2026-12-14T09:00:00Z',
        is_billable: true,
        work_note: null,
        evidence_url: null,
        verified_by: null,
        verified_at: null,
        deleted_at: '2026-12-14T09:30:00Z',
        created_at: '2026-12-14T04:00:00Z',
        updated_at: '2026-12-14T09:30:00Z',
      },
      {
        id: 'zero-log',
        task_id: validUuid,
        user_id: 'u-1',
        log_date: '2026-12-14',
        hours_spent: 0,
        started_at: '2026-12-14T04:00:00Z',
        ended_at: '2026-12-14T04:00:00Z',
        is_billable: true,
        work_note: null,
        evidence_url: null,
        verified_by: null,
        verified_at: null,
        deleted_at: null,
        created_at: '2026-12-14T04:00:00Z',
        updated_at: '2026-12-14T04:00:00Z',
      },
    ] as TimeLogRecord[]

    expect(calculateWorkingHourSummary(edgeLogs, now)).toEqual({
      dailyHours: 0,
      weeklyHours: 0,
      totalRecordedHours: 0,
      verifiedHours: 0,
      pendingHours: 0,
    })
  })

  it('keeps review_leave RPC strictly within { leave_id, decision } and clarifies local-only UI note', async () => {
    await reviewLeaveRequest({
      leave_id: sampleLeave.id,
      decision: 'rejected',
    })
    expect(mockRpc).toHaveBeenCalledWith('review_leave', {
      leave_id: sampleLeave.id,
      decision: 'rejected',
    })
    const rpcArgs = mockRpc.mock.calls[0]?.[1] as Record<string, unknown>
    expect(Object.keys(rpcArgs).sort()).toEqual(['decision', 'leave_id'])

    expect(leaveDecisionDialogSource).not.toContain('Required before submitting rejection via review_leave')
    expect(leaveDecisionDialogSource).toContain('Saved with the rejected leave record.')
    expect(leaveDecisionDialogSource).toContain('key={`${leave.id}-${decision}`}')
  })

  it('round-trips rejection_note from reviewLeaveWithPolicy write response through getLeaveById (DEF-02)', async () => {
    const specialNote = "Team at capacity — can't approve\nSecond line (தமிழ்)"
    const rejectedLeave: LeaveRecord = {
      ...sampleLeave,
      status: 'rejected',
      approved_by: 'dir-1',
      rejection_note: specialNote,
    }

    mockRpc.mockResolvedValueOnce({ data: rejectedLeave, error: null })
    const written = await reviewLeaveWithPolicy({
      leave_id: sampleLeave.id,
      decision: 'rejected',
      note: specialNote,
    })
    expect(written?.rejection_note).toBe(specialNote)

    mockLeaveSingle.mockResolvedValueOnce({ data: rejectedLeave, error: null })
    const fetched = await getLeaveById(sampleLeave.id)
    expect(fetched.status).toBe('rejected')
    expect(fetched.rejection_note).toBe(specialNote)

    mockRpc.mockResolvedValueOnce({ error: { message: 'Not authorized to review leave requests.' } })
    await expect(
      reviewLeaveWithPolicy({
        leave_id: sampleLeave.id,
        decision: 'rejected',
        note: specialNote,
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })
})
