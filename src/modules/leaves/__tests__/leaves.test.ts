import { beforeEach, describe, expect, it, vi } from 'vitest'
import routerSource from '@/app/router.tsx?raw'
import navigationSource from '@/components/layout/navigation.ts?raw'
import topNavbarSource from '@/components/layout/TopNavbar.tsx?raw'
import statusBadgeSource from '@/components/shared/StatusBadge.tsx?raw'
import applyLeaveDialogSource from '@/modules/leaves/components/ApplyLeaveDialog.tsx?raw'
import leaveApprovalsPageSource from '@/modules/leaves/pages/LeaveApprovalsPage.tsx?raw'
import leaveDecisionDialogSource from '@/modules/leaves/components/LeaveDecisionDialog.tsx?raw'
import leavesPageSource from '@/modules/leaves/pages/LeavesPage.tsx?raw'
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
  reviewLeaveWithPolicy,
  type LeaveRecord,
} from '@/modules/leaves/services/leaves.service'
import {
  buildLeaveTypeOptions,
  calculateLeaveDays,
  canApproveOrRejectLeave,
  canArchiveLeaveRequest,
  computeLeaveSummary,
  filterLeaveRecords,
  formatKolkataBusinessDate,
  getLeaveStatusBadgeVariant,
} from '@/modules/leaves/utils/leave-helpers'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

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

const syntheticLeave: LeaveRecord = {
  id: '550e8400-e29b-41d4-a716-446655440010',
  user_id: 'user-1',
  start_date: '2026-12-20',
  end_date: '2026-12-22',
  leave_type: 'annual',
  status: 'pending',
  approved_by: null,
  deleted_at: null,
  created_at: '2026-12-14T00:00:00Z',
  updated_at: '2026-12-14T00:00:00Z',
}

const sampleEmployees: EmployeeRecord[] = [
  {
    id: 'user-1',
    email: 'maya.lin@example.test',
    full_name: 'Maya Lin',
    role: 'employee',
    department: 'Client Operations',
    daily_capacity_hrs: 8,
    is_active: true,
  },
  {
    id: 'user-2',
    email: 'elena.rossi@example.test',
    full_name: 'Elena Rossi',
    role: 'employee',
    department: 'Engineering',
    daily_capacity_hrs: 8,
    is_active: true,
  },
]

const sampleLeaves: LeaveRecord[] = [
  syntheticLeave,
  {
    id: '550e8400-e29b-41d4-a716-446655440011',
    user_id: 'user-2',
    start_date: '2026-12-24',
    end_date: '2026-12-25',
    leave_type: 'sick',
    status: 'approved',
    approved_by: 'dir-1',
    deleted_at: null,
    created_at: '2026-12-10T00:00:00Z',
    updated_at: '2026-12-11T00:00:00Z',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440012',
    user_id: 'user-1',
    start_date: '2026-11-10',
    end_date: '2026-11-10',
    leave_type: 'casual',
    status: 'rejected',
    approved_by: 'dir-1',
    deleted_at: null,
    created_at: '2026-11-08T00:00:00Z',
    updated_at: '2026-11-09T00:00:00Z',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440013',
    user_id: 'user-1',
    start_date: '2026-10-01',
    end_date: '2026-10-01',
    leave_type: 'annual',
    status: 'pending',
    approved_by: null,
    deleted_at: '2026-10-01T10:00:00Z',
    created_at: '2026-09-29T00:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
  },
]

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

  it('calculates inclusive leave durations and Kolkata business dates', () => {
    expect(calculateLeaveDays('2026-12-20', '2026-12-22')).toBe(3)
    expect(calculateLeaveDays('2026-12-20', '2026-12-20')).toBe(1)
    expect(calculateLeaveDays('2026-12-30', '2027-01-02')).toBe(4)
    expect(calculateLeaveDays('2026-12-22', '2026-12-20')).toBe(0)
    expect(calculateLeaveDays('2026-02-30', '2026-03-01')).toBe(0)
    expect(formatKolkataBusinessDate('2026-12-14T20:30:00Z')).toBe('2026-12-15')
  })

  it('filters leave records, excludes deleted rows, and computes summaries', () => {
    const employeesMap = new Map(sampleEmployees.map((e) => [e.id, e]))

    const byName = filterLeaveRecords(sampleLeaves, employeesMap, {
      searchQuery: 'maya',
      department: 'all',
      leaveType: 'all',
      status: 'all',
      dateFrom: '',
      dateTo: '',
    })
    expect(byName).toHaveLength(2)

    const byDepartment = filterLeaveRecords(sampleLeaves, employeesMap, {
      searchQuery: '',
      department: 'Engineering',
      leaveType: 'all',
      status: 'approved',
      dateFrom: '2026-12-20',
      dateTo: '2026-12-31',
    })
    expect(byDepartment).toHaveLength(1)
    expect(byDepartment[0]?.user_id).toBe('user-2')

    expect(computeLeaveSummary(sampleLeaves)).toEqual({
      total: 3,
      pending: 1,
      approved: 1,
      rejected: 1,
    })

    expect(computeLeaveSummary([])).toEqual({
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    })

    expect(buildLeaveTypeOptions(sampleLeaves).map((o) => o.value)).toEqual([
      'all',
      'annual',
      'sick',
      'casual',
      'unpaid',
    ])
  })

  it('enforces archive and role authorization rules cleanly', () => {
    expect(canApproveOrRejectLeave('director')).toBe(true)
    expect(canApproveOrRejectLeave('system_manager')).toBe(true)
    expect(canApproveOrRejectLeave('dept_lead')).toBe(true)
    expect(canApproveOrRejectLeave('employee')).toBe(false)

    expect(
      canArchiveLeaveRequest({ id: 'user-1', role: 'employee' }, syntheticLeave),
    ).toBe(true)
    expect(
      canArchiveLeaveRequest({ id: 'user-2', role: 'employee' }, syntheticLeave),
    ).toBe(false)
    expect(
      canArchiveLeaveRequest({ id: 'dir-1', role: 'director' }, syntheticLeave),
    ).toBe(true)
    expect(
      canArchiveLeaveRequest({ id: 'dir-1', role: 'director' }, sampleLeaves[1]),
    ).toBe(false)

    expect(getLeaveStatusBadgeVariant('pending')).toBe('warning')
    expect(getLeaveStatusBadgeVariant('approved')).toBe('success')
    expect(getLeaveStatusBadgeVariant('rejected')).toBe('destructive')
  })

  it('integrates real leave hooks, BFF compatibility, and /leaves routing without mock stores', () => {
    expect(routerSource).toContain("path: 'leaves'")
    expect(routerSource).toContain('element: <LeavesPage />')
    expect(navigationSource).toContain("to: '/leaves'")
    expect(topNavbarSource).toContain("'/leaves': 'Leave Management'")
    expect(statusBadgeSource).not.toContain('approved')

    expect(leavesPageSource).toContain('useMyLeaves')
    expect(leavesPageSource).toContain('useLeaves')
    expect(leavesPageSource).toContain('useCreateLeaveMutation')
    expect(leavesPageSource).toContain('useReviewLeaveMutation')
    expect(leavesPageSource).toContain('useArchiveLeaveMutation')
    expect(applyLeaveDialogSource).toContain('getKolkataTodayString')

    for (const source of [leavesPageSource, applyLeaveDialogSource]) {
      expect(source).not.toContain('supabase.auth.getUser')
      expect(source).not.toContain('supabase.auth.getSession')
      expect(source).not.toContain('signInWithPassword')
      expect(source).not.toContain('leaves.mock')
      expect(source).not.toContain('leaves.store')
    }
  })

  it('preserves DEF-EMS-02 non-persistence disclaimer and avoids duplicate queries in LeaveApprovalsPage (DEF-EMS-06)', async () => {
    await reviewLeaveRequest({
      leave_id: syntheticLeave.id,
      decision: 'rejected',
    })
    expect(mockRpc).toHaveBeenLastCalledWith('review_leave', {
      leave_id: syntheticLeave.id,
      decision: 'rejected',
    })

    expect(leaveDecisionDialogSource).toContain(
      'Saved with the rejected leave record.',
    )
    expect(leaveDecisionDialogSource).toContain(
      "await onConfirmDecision(leave.id, decision, getValues('reviewNote'))",
    )
    expect(leaveApprovalsPageSource).toContain('useLeaves({})')
    expect(leaveApprovalsPageSource).not.toContain('usePendingLeaves')
  })

  it('forwards rejection_note verbatim, handles whitespace/empty notes, and returns updated record from reviewLeaveWithPolicy (DEF-02)', async () => {
    const specialNote = "Can't approve:\nOverlaps release (தமிழ்)"
    const rejectedRow: LeaveRecord = {
      ...syntheticLeave,
      status: 'rejected',
      approved_by: 'dir-1',
      rejection_note: specialNote,
    }

    mockRpc.mockResolvedValueOnce({ data: rejectedRow, error: null })
    const result = await reviewLeaveWithPolicy({
      leave_id: syntheticLeave.id,
      decision: 'rejected',
      note: `  ${specialNote}  \n`,
    })
    expect(mockRpc).toHaveBeenCalledWith('review_leave_with_policy', {
      p_leave_id: syntheticLeave.id,
      p_decision: 'rejected',
      p_note: specialNote,
    })
    expect(result).toEqual(rejectedRow)
    expect(result?.rejection_note).toBe(specialNote)

    // Whitespace-only note normalizes to null without inventing a mandatory DB error.
    mockRpc.mockResolvedValueOnce({
      data: { ...rejectedRow, rejection_note: null },
      error: null,
    })
    const emptyNoteResult = await reviewLeaveWithPolicy({
      leave_id: syntheticLeave.id,
      decision: 'rejected',
      note: '   \n\t  ',
    })
    expect(mockRpc).toHaveBeenLastCalledWith('review_leave_with_policy', {
      p_leave_id: syntheticLeave.id,
      p_decision: 'rejected',
      p_note: null,
    })
    expect(emptyNoteResult?.rejection_note).toBeNull()

    // Missing note on legacy unmigrated void RPC response resolves cleanly to null.
    mockRpc.mockResolvedValueOnce({ data: null, error: null })
    const legacyVoidResult = await reviewLeaveWithPolicy({
      leave_id: syntheticLeave.id,
      decision: 'rejected',
    })
    expect(mockRpc).toHaveBeenLastCalledWith('review_leave_with_policy', {
      p_leave_id: syntheticLeave.id,
      p_decision: 'rejected',
      p_note: null,
    })
    expect(legacyVoidResult).toBeNull()

    // Subsequent listLeaves read preserves rejection_note.
    const filterEq = vi.fn().mockResolvedValueOnce({ data: [rejectedRow], error: null })
    mockOrder.mockReturnValueOnce({ eq: filterEq })
    const listed = await listLeaves({ status: 'rejected' })
    expect(filterEq).toHaveBeenCalledWith('status', 'rejected')
    expect(listed[0]?.rejection_note).toBe(specialNote)
  })
})
