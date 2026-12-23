import { describe, expect, it } from 'vitest'
import clientsPageSource from '@/modules/crm/pages/ClientsPage.tsx?raw'
import clientFormSource from '@/modules/crm/components/ClientFormDialog.tsx?raw'
import leadsPageSource from '@/modules/crm/pages/LeadsPage.tsx?raw'
import convertDialogSource from '@/modules/crm/components/ConvertLeadDialog.tsx?raw'
import communicationSource from '@/modules/crm/components/CommunicationHistorySection.tsx?raw'
import followUpSource from '@/modules/crm/components/FollowUpManagementSection.tsx?raw'
import leadDrawerSource from '@/modules/crm/components/LeadDetailsDrawerContent.tsx?raw'
import leadFormSource from '@/modules/crm/components/LeadFormDialog.tsx?raw'
import proposalSource from '@/modules/crm/components/ProposalSection.tsx?raw'
import {
  ACTIVITY_CHANNEL_OPTIONS,
  LEAD_STAGE_LABELS,
  LEAD_STAGE_OPTIONS,
} from '@/modules/crm/constants/crm.constants'
import {
  addDaysToIsoDate,
  formatIsoDateDisplay,
  isValidIsoDate,
  parseIsoDateParts,
} from '@/modules/crm/utils/date.utils'

describe('CRM UI integration and schema alignment', () => {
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

  it('uses exact approved lead stages without Negotiation and valid activity channels', () => {
    expect(LEAD_STAGE_OPTIONS).toEqual([
      'new',
      'contacted',
      'qualified',
      'proposal',
      'won',
      'lost',
    ])
    expect(Object.values(LEAD_STAGE_LABELS)).toEqual([
      'New',
      'Contacted',
      'Qualified',
      'Proposal',
      'Won',
      'Lost',
    ])
    expect(leadFormSource).not.toContain('Negotiation')
    expect(leadsPageSource).not.toContain('Negotiation')
    expect(ACTIVITY_CHANNEL_OPTIONS).toEqual([
      'Call',
      'Email',
      'Meeting',
      'Internal Note',
    ])
  })

  it('wires CRM UI components to real backend hooks without mock runtime data', () => {
    const sources = [
      clientsPageSource,
      leadsPageSource,
      convertDialogSource,
      communicationSource,
      followUpSource,
      leadDrawerSource,
      leadFormSource,
      proposalSource,
    ]
    for (const src of sources) {
      expect(src).not.toContain('crm.mock')
      expect(src).not.toContain('useCrmStore')
    }

    expect(clientsPageSource).toContain('useClients')
    expect(clientsPageSource).toContain('useArchiveClientMutation')
    expect(leadsPageSource).toContain('useLeads')
    expect(communicationSource).toContain('useLeadActivities')
    expect(followUpSource).toContain('useFollowUpSummary')
    expect(leadDrawerSource).toContain('useLead(')
    expect(proposalSource).toContain('useUpdateLeadMutation')
  })

  it('keeps ConvertLeadDialog wired to useConvertLeadMutation with Project Name and Target Date', () => {
    expect(convertDialogSource).toContain('useConvertLeadMutation')
    expect(convertDialogSource).toContain('Project Name')
    expect(convertDialogSource).toContain('Target Date')
    expect(convertDialogSource).toContain('Lead ID')
    expect(convertDialogSource).not.toContain('Scope Summary')
    expect(convertDialogSource).not.toContain('Negotiation')
  })

  it('aligns ClientFormDialog strictly with persisted database columns', () => {
    expect(clientFormSource).toContain('Company Name')
    expect(clientFormSource).toContain('Primary Contact')
    expect(clientFormSource).toContain('Contact Email')
    expect(clientFormSource).toContain('Contact Number')
    expect(clientFormSource).toContain('PhoneInput')
    expect(clientFormSource).toContain('Country / Location')
    expect(clientFormSource).not.toContain('accountOwner')
    expect(clientFormSource).not.toContain('industry')
    expect(clientFormSource).not.toContain('notes')
  })
})
