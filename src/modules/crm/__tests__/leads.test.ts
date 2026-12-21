import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createLeadSchema, leadStageSchema } from '@/modules/crm/schemas/leads.schemas'
import {
  LeadsModuleError,
  archiveLead,
  createLead,
  listLeads,
  updateLead,
  updateLeadStage,
} from '@/modules/crm/services/leads.service'

const mockOrder = vi.fn()
const mockSingle = vi.fn()
const mockEq = vi.fn()
const mockUpdate = vi.fn()
const mockRpc = vi.fn().mockResolvedValue({ error: null })

const mockGetCurrentAuthenticatedUser = vi.fn()

vi.mock('@/modules/auth/services/auth.service', () => ({
  getCurrentAuthenticatedUser: () => mockGetCurrentAuthenticatedUser(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        is: () => ({
          order: (...args: unknown[]) => mockOrder(...args),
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
          eq: (...eqArgs: unknown[]) => {
            mockEq(...eqArgs)
            return {
              select: () => ({
                single: (...sArgs: unknown[]) => mockSingle(...sArgs),
              }),
            }
          },
        }
      },
    }),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}))

const syntheticLead = {
  id: 'lead-1',
  client_id: null,
  prospect_name: 'Synthetic Prospect',
  country: 'US',
  title: 'ERP Rollout',
  source: 'Referral',
  stage: 'new' as const,
  owner_id: 'owner-1',
  next_followup_at: null,
  next_action: null,
  outcome: null,
  proposal_url: null,
  proposal_version: 1,
  deleted_at: null,
  created_at: '2026-12-14T00:00:00Z',
  updated_at: '2026-12-14T00:00:00Z',
}

describe('leads module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCurrentAuthenticatedUser.mockResolvedValue({ user: { id: 'owner-1' } })
    mockOrder.mockResolvedValue({ data: [syntheticLead], error: null })
    mockSingle.mockResolvedValue({ data: syntheticLead, error: null })
    mockEq.mockResolvedValue({ error: null })
    mockRpc.mockResolvedValue({ error: null })
  })

  it('validates lead stages and form inputs', () => {
    expect(leadStageSchema.safeParse('new').success).toBe(true)
    expect(leadStageSchema.safeParse('invalid_stage').success).toBe(false)

    expect(
      createLeadSchema.safeParse({
        prospect_name: 'Synthetic Prospect',
        title: 'ERP Rollout',
        stage: 'new',
        proposal_version: 1,
      }).success,
    ).toBe(true)

    expect(
      createLeadSchema.safeParse({
        prospect_name: 'A',
        title: '',
      }).success,
    ).toBe(false)
  })

  it('fetches, creates, updates, and archives leads', async () => {
    const leads = await listLeads()
    expect(leads).toHaveLength(1)
    expect(leads[0].title).toBe('ERP Rollout')

    const created = await createLead({
      prospect_name: 'Synthetic Prospect',
      title: 'ERP Rollout',
    })
    expect(created.id).toBe('lead-1')

    const updated = await updateLead('lead-1', { title: 'Updated Rollout' })
    expect(updated.id).toBe('lead-1')

    await updateLeadStage('lead-1', 'qualified')
    expect(mockUpdate).toHaveBeenCalledWith({ stage: 'qualified' })

    await archiveLead('lead-1')
    expect(mockRpc).toHaveBeenCalledWith('archive_lead', {
      p_lead_id: 'lead-1',
    })
  })

  it('throws LeadsModuleError on database failures', async () => {
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: 'RLS denied' } })
    await expect(listLeads()).rejects.toBeInstanceOf(LeadsModuleError)
  })

  it('unwraps array rows on createLead so notification uses created.title instead of undefined', async () => {
    mockSingle.mockResolvedValueOnce({ data: [syntheticLead], error: null })
    const created = await createLead({
      prospect_name: 'Synthetic Prospect',
      title: 'ERP Rollout',
    })
    expect(created.id).toBe('lead-1')
    expect(created.title).toBe('ERP Rollout')
    expect(`Created lead "${created.title}".`).toBe('Created lead "ERP Rollout".')

    mockSingle.mockResolvedValueOnce({ data: [syntheticLead], error: null })
    const updated = await updateLead('lead-1', { title: 'ERP Rollout' })
    expect(updated.title).toBe('ERP Rollout')

    mockSingle.mockResolvedValueOnce({ data: [], error: null })
    await expect(
      createLead({
        prospect_name: 'Synthetic Prospect',
        title: 'ERP Rollout',
      }),
    ).rejects.toBeInstanceOf(LeadsModuleError)
  })
})
