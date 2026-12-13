import { describe, expect, it } from 'vitest'
import convertDialogSource from '@/modules/crm/components/ConvertLeadDialog.tsx?raw'
import leadFormSource from '@/modules/crm/components/LeadFormDialog.tsx?raw'
import {
  COMMUNICATION_CHANNELS,
  INITIAL_MOCK_CLIENTS,
  INITIAL_MOCK_LEADS,
  LEAD_STAGE_OPTIONS,
  LEAD_STATUS_OPTIONS,
} from '@/modules/crm/services/crm.mock'
import {
  addDaysToIsoDate,
  classifyFollowUpDate,
  formatDateTimeDisplay,
  formatIsoDateDisplay,
  isValidIsoDate,
  isValidLocalDateTime,
  parseIsoDateParts,
} from '@/modules/crm/utils/date.utils'

describe('CRM date utilities, stages, and conversion boundaries', () => {
  it('validates real calendar dates without timezone shifts', () => {
    expect(isValidIsoDate('2026-12-14')).toBe(true)
    expect(isValidIsoDate('2026-02-29')).toBe(false)
    expect(isValidIsoDate('2024-02-29')).toBe(true)
    expect(isValidIsoDate('14-12-2026')).toBe(false)

    expect(parseIsoDateParts('2026-12-14')).toEqual({
      year: 2026,
      month: 12,
      day: 14,
    })
    expect(addDaysToIsoDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(formatIsoDateDisplay('2026-12-14')).toContain('14')
  })

  it('validates local datetime values and classifies follow-up buckets', () => {
    expect(isValidLocalDateTime('2026-12-14T09:30')).toBe(true)
    expect(isValidLocalDateTime('2026-12-14 23:59')).toBe(true)
    expect(isValidLocalDateTime('2026-12-14T25:00')).toBe(false)
    expect(formatDateTimeDisplay('2026-12-14T09:30')).toContain('09:30')

    expect(classifyFollowUpDate('2026-12-13', '2026-12-14')).toBe('overdue')
    expect(classifyFollowUpDate('2026-12-14', '2026-12-14')).toBe('today')
    expect(classifyFollowUpDate('2026-12-15', '2026-12-14')).toBe('upcoming')
  })

  it('uses exact approved lead stages without Negotiation and distinct statuses', () => {
    expect(LEAD_STAGE_OPTIONS).toEqual([
      'New',
      'Contacted',
      'Qualified',
      'Proposal',
      'Won',
      'Lost',
    ])
    expect(LEAD_STAGE_OPTIONS).not.toContain('Negotiation')
    expect(leadFormSource).not.toContain('Negotiation')
    expect(LEAD_STATUS_OPTIONS).toEqual([
      'Open',
      'Follow-up Due',
      'On Hold',
      'Closed',
    ])
    expect(COMMUNICATION_CHANNELS).toEqual([
      'Call',
      'Email',
      'Meeting',
      'Note',
    ])
    expect(INITIAL_MOCK_CLIENTS.every((client) => !client.isArchived)).toBe(true)
    expect(INITIAL_MOCK_LEADS.length).toBeGreaterThan(0)
  })

  it('keeps ConvertLeadDialog scoped to Project Name, Target Date, and disabled conversion', () => {
    expect(convertDialogSource).toContain('Project Name')
    expect(convertDialogSource).toContain('Target Date')
    expect(convertDialogSource).toContain('Lead ID')
    expect(convertDialogSource).toContain('disabled')
    expect(convertDialogSource).not.toContain('Scope Summary')
    expect(convertDialogSource).not.toContain('Negotiation')
  })
})
