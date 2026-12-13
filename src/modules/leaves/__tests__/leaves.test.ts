import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createLeaveSchema,
  reviewLeaveSchema,
} from '@/modules/leaves/schemas/leaves.schemas'
import {
  LeavesModuleError,
  archiveLeaveRequest,
  createLeaveRequest,
  listLeaves,
  reviewLeaveRequest,
} from '@/modules/leaves/services/leaves.service'

const mockOrder = vi.fn()
const mockLimit = vi.fn()
const mockSingle = vi.fn()
const mockEq = vi.fn()
const mockUpdate = vi.fn()
const mockRpc = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({
      select: () => ({
        is: () => ({
          order: (...args: unknown[]) => mockOrder(...args),
        }),
        eq: () => ({
          in: () => ({
            is: () => ({
              lte: () => ({
                gte: () => ({
                  limit: (...args: unknown[]) => mockLimit(...args),
                }),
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
      update: (...args: unknown[]) => {
        mockUpdate(...args)
        return {
          eq: (...eqArgs: unknown[]) => mockEq(...eqArgs),
        }
      },
    }),
  },
}))

const syntheticLeave = {
  id: '550e8400-e29b-41d4-a716-446655440010',
  user_id: 'user-1',
  start_date: '2026-12-20',
  end_date: '2026-12-22',
  leave_type: 'annual',
  status: 'pending' as const,
  approved_by: null,
  deleted_at: null,
  created_at: '2026-12-14T00:00:00Z',
  updated_at: '2026-12-14T00:00:00Z',
}

describe('leaves module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockOrder.mockResolvedValue({ data: [syntheticLeave], error: null })
    mockLimit.mockResolvedValue({ data: [], error: null })
    mockSingle.mockResolvedValue({ data: syntheticLeave, error: null })
    mockEq.mockResolvedValue({ error: null })
    mockRpc.mockResolvedValue({ error: null })
  })

  it('validates leave request and review schemas', () => {
    expect(
      createLeaveSchema.safeParse({
        start_date: '2026-12-20',
        end_date: '2026-12-22',
        leave_type: 'annual',
      }).success,
    ).toBe(true)

    expect(
      createLeaveSchema.safeParse({
        start_date: '2026-12-25',
        end_date: '2026-12-20',
        leave_type: 'annual',
      }).success,
    ).toBe(false)

    expect(
      reviewLeaveSchema.safeParse({
        leave_id: syntheticLeave.id,
        decision: 'approved',
      }).success,
    ).toBe(true)
  })

  it('lists, creates, prevents overlap, and archives leave without select()', async () => {
    const leaves = await listLeaves()
    expect(leaves).toHaveLength(1)

    const created = await createLeaveRequest('user-1', {
      start_date: '2026-12-20',
      end_date: '2026-12-22',
      leave_type: 'annual',
    })
    expect(created.id).toBe(syntheticLeave.id)

    mockLimit.mockResolvedValueOnce({ data: [{ id: 'existing' }], error: null })
    await expect(
      createLeaveRequest('user-1', {
        start_date: '2026-12-21',
        end_date: '2026-12-23',
        leave_type: 'annual',
      }),
    ).rejects.toMatchObject({ code: 'OVERLAPPING_LEAVE' })

    await archiveLeaveRequest(syntheticLeave.id)
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ deleted_at: expect.any(String) }),
    )
  })

  it('calls review_leave RPC with exact parameters and handles unauthorized errors', async () => {
    await reviewLeaveRequest({
      leave_id: syntheticLeave.id,
      decision: 'approved',
    })
    expect(mockRpc).toHaveBeenCalledWith('review_leave', {
      leave_id: syntheticLeave.id,
      decision: 'approved',
    })

    mockRpc.mockResolvedValueOnce({ error: { message: 'permission denied' } })
    await expect(
      reviewLeaveRequest({
        leave_id: syntheticLeave.id,
        decision: 'rejected',
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })

  it('throws LeavesModuleError on database errors', async () => {
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: 'DB error' } })
    await expect(listLeaves()).rejects.toBeInstanceOf(LeavesModuleError)
  })
})
