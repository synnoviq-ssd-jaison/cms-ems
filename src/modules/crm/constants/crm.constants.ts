import type { ActivityChannel } from '@/modules/crm/schemas/lead-activities.schemas'
import type { DbLeadStage } from '@/modules/crm/schemas/leads.schemas'
import type { ClientStatus } from '@/modules/crm/types/crm.types'

export const CLIENT_STATUS_OPTIONS: readonly ClientStatus[] = [
  'Active',
  'Onboarding',
  'At Risk',
  'Inactive',
]

export const LEAD_STAGE_OPTIONS: readonly DbLeadStage[] = [
  'new',
  'contacted',
  'qualified',
  'proposal',
  'won',
  'lost',
]

export const LEAD_STAGE_LABELS: Record<DbLeadStage, string> = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  proposal: 'Proposal',
  won: 'Won',
  lost: 'Lost',
}

export const LEAD_SOURCE_OPTIONS: readonly string[] = [
  'Inbound Web Form',
  'Partner Referral',
  'Direct Outreach',
  'Industry Event',
  'Existing Client Expansion',
]

export const ACTIVITY_CHANNEL_OPTIONS: readonly ActivityChannel[] = [
  'Call',
  'Email',
  'Meeting',
  'Internal Note',
]
