import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  convertLeadSchema,
  isValidKolkataTargetDate,
} from '@/modules/crm/schemas/lead-conversion.schemas'
import {
  LeadConversionError,
  convertLead,
} from '@/modules/crm/services/lead-conversion.service'

const mockRpc = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}))

const VALID_LEAD_ID = '550e8400-e29b-41d4-a716-446655440000'
const FUTURE_DATE = '2099-12-31'

describe('lead conversion', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRpc.mockResolvedValue({ data: 'proj-uuid-123', error: null })
  })

  it('validates conversion input and Asia/Kolkata target dates', () => {
    const now = new Date('2026-12-14T12:00:00+05:30')
    expect(isValidKolkataTargetDate('2026-12-14', now)).toBe(true)
    expect(isValidKolkataTargetDate('2026-12-13', now)).toBe(false)
    expect(isValidKolkataTargetDate('invalid', now)).toBe(false)

    expect(
      convertLeadSchema.safeParse({
        lead: VALID_LEAD_ID,
        project_name: 'New ERP Project',
        target_date: FUTURE_DATE,
      }).success,
    ).toBe(true)

    expect(
      convertLeadSchema.safeParse({
        lead: 'not-a-uuid',
        project_name: 'A',
        target_date: '2020-01-01',
      }).success,
    ).toBe(false)
  })

  it('calls convert_lead RPC with exact verified parameters', async () => {
    const result = await convertLead({
      lead: VALID_LEAD_ID,
      project_name: 'New ERP Project',
      target_date: FUTURE_DATE,
    })

    expect(result.projectId).toBe('proj-uuid-123')
    expect(mockRpc).toHaveBeenCalledWith('convert_lead', {
      lead: VALID_LEAD_ID,
      project_name: 'New ERP Project',
      target_date: FUTURE_DATE,
    })
  })

  it('maps already-converted, unauthorized, and database errors', async () => {
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Lead has already been converted' },
    })
    await expect(
      convertLead({
        lead: VALID_LEAD_ID,
        project_name: 'New ERP Project',
        target_date: FUTURE_DATE,
      }),
    ).rejects.toMatchObject({ code: 'ALREADY_CONVERTED' })

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'permission denied for function convert_lead' },
    })
    await expect(
      convertLead({
        lead: VALID_LEAD_ID,
        project_name: 'New ERP Project',
        target_date: FUTURE_DATE,
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' })

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'unexpected db failure' },
    })
    await expect(
      convertLead({
        lead: VALID_LEAD_ID,
        project_name: 'New ERP Project',
        target_date: FUTURE_DATE,
      }),
    ).rejects.toBeInstanceOf(LeadConversionError)
  })
})
