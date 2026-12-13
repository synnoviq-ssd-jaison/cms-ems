import type { DbLeadStage } from '@/modules/crm/schemas/leads.schemas'

export type ClientStatus = 'Active' | 'Onboarding' | 'At Risk' | 'Inactive'

export interface Client {
  id: string
  companyName: string
  contactName: string
  contactEmail: string
  contactPhone: string
  industry: string
  accountOwner: string
  status: ClientStatus
  isArchived?: boolean
  archivedAt?: string
  activeProjectsCount: number
  city: string
  notes: string
  createdAt: string
}

export interface CreateClientInput {
  companyName: string
  contactName: string
  contactEmail: string
  contactPhone: string
  industry: string
  accountOwner: string
  status: ClientStatus
  city: string
  notes: string
}

export type ClientFormInput = CreateClientInput

export type LeadStage = 'New' | 'Contacted' | 'Qualified' | 'Proposal' | 'Won' | 'Lost'

export type LeadStageKey = DbLeadStage
