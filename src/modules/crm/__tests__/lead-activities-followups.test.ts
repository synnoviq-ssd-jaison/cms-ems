import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createLeadActivitySchema } from '@/modules/crm/schemas/lead-activities.schemas'
import {
  LeadActivitiesModuleError,
  createLeadActivity,
  listLeadActivities,
} from '@/modules/crm/services/lead-activities.service'
import {
  categorizeFollowUp,
  getFollowUpBuckets,
  getKolkataDateString,
} from '@/modules/crm/services/followups.service'
import type { LeadRecord } from '@/modules/crm/services/leads.service'

const mockOrder = vi.fn()
const mockSingle = vi.fn()
const mockInsert = vi.fn()

const mockGetCurrentAuthenticatedUser = vi.fn()

vi.mock('@/modules/auth/services/auth.service', () => ({
  getCurrentAuthenticatedUser: () => mockGetCurrentAuthenticatedUser(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: (...args: unknown[]) => mockOrder(...args),
        }),
      }),
      insert: (payload: unknown) => {
        mockInsert(payload)
        return {
          select: () => ({
            single: (...args: unknown[]) => mockSingle(...args),
          }),
        }
      },
    }),
  },
}))

const syntheticActivity = {
  id: 'act-1',
  lead_id: '550e8400-e29b-41d4-a716-446655440000',
  actor_id: 'actor-1',
  channel: 'Call',
  summary: 'Discussed project timeline',
  created_at: '2026-12-14T06:00:00Z',
  updated_at: '2026-12-14T06:00:00Z',
}

function makeLead(overrides: Partial<LeadRecord>): LeadRecord {
  return {
    id: 'lead-1',
    client_id: null,
    prospect_name: 'Synthetic Lead',
    country: 'IN',
    title: 'CRM Setup',
    source: 'Inbound',
    stage: 'qualified',
    owner_id: 'owner-1',
    next_followup_at: null,
    next_action: null,
    outcome: null,
    proposal_url: null,
    proposal_version: 1,
    deleted_at: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  }
}

describe('lead activities & follow-up management', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCurrentAuthenticatedUser.mockResolvedValue({ user: { id: 'actor-1' } })
    mockOrder.mockResolvedValue({ data: [syntheticActivity], error: null })
    mockSingle.mockResolvedValue({ data: syntheticActivity, error: null })
  })

  it('validates activity creation schema', () => {
    expect(
      createLeadActivitySchema.safeParse({
        lead_id: '550e8400-e29b-41d4-a716-446655440000',
        channel: 'Call',
        summary: 'Follow-up call completed',
      }).success,
    ).toBe(true)

    expect(
      createLeadActivitySchema.safeParse({
        lead_id: 'bad-id',
        channel: 'Call',
        summary: 'A',
      }).success,
    ).toBe(false)
  })

  it('lists and creates lead activities', async () => {
    const list = await listLeadActivities('550e8400-e29b-41d4-a716-446655440000')
    expect(list).toHaveLength(1)

    const cases: Array<[ 'Call' | 'Email' | 'Meeting' | 'Internal Note', string ]> = [
      ['Call', 'call'],
      ['Email', 'email'],
      ['Meeting', 'meeting'],
      ['Internal Note', 'note'],
    ]

    for (const [uiChannel, dbChannel] of cases) {
      mockInsert.mockClear()
      await createLeadActivity({
        lead_id: '550e8400-e29b-41d4-a716-446655440000',
        channel: uiChannel,
        summary: `Test ${uiChannel}`,
      })
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: dbChannel,
          summary: `Test ${uiChannel}`,
        }),
      )
    }
  })

  it('throws LeadActivitiesModuleError on database error', async () => {
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: 'RLS error' } })
    await expect(
      listLeadActivities('550e8400-e29b-41d4-a716-446655440000'),
    ).rejects.toBeInstanceOf(LeadActivitiesModuleError)
  })

  it('categorizes follow-ups using Asia/Kolkata business dates and excludes closed leads', () => {
    const now = new Date('2026-12-14T12:00:00+05:30')
    expect(getKolkataDateString(now)).toBe('2026-12-14')

    expect(categorizeFollowUp('2026-12-14T23:00:00+05:30', now)).toBe('today')
    expect(categorizeFollowUp('2026-12-15T09:00:00+05:30', now)).toBe('upcoming')
    expect(categorizeFollowUp('2026-12-13T18:00:00+05:30', now)).toBe('overdue')

    const summary = getFollowUpBuckets(
      [
        makeLead({ id: 'l-today', next_followup_at: '2026-12-14T16:00:00+05:30' }),
        makeLead({ id: 'l-upcoming', next_followup_at: '2026-12-16T10:00:00+05:30' }),
        makeLead({ id: 'l-overdue', next_followup_at: '2026-12-12T10:00:00+05:30' }),
        makeLead({ id: 'l-stalled', next_followup_at: null, updated_at: '2026-12-01T00:00:00Z' }),
        makeLead({ id: 'l-won', stage: 'won', next_followup_at: '2026-12-14T16:00:00+05:30' }),
      ],
      now,
    )

    expect(summary.counts).toEqual({
      today: 1,
      upcoming: 1,
      overdue: 1,
      pendingTotal: 3,
      stalled: 1,
    })
  })
})
