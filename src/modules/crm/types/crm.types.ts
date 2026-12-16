import type { DbLeadStage } from '@/modules/crm/schemas/leads.schemas'

export type ClientStatus = 'Active' | 'Archived'

export interface Client {
  id: string
  companyName: string
  contactName: string
  contactEmail: string
  accountOwner: string
  status: ClientStatus
  isArchived?: boolean
  archivedAt?: string
  city: string
  createdAt: string
  updatedAt?: string
}

export interface CreateClientInput {
  companyName: string
  contactName: string
  contactEmail: string
  city: string
}

export type ClientFormInput = CreateClientInput

export type LeadStage = 'New' | 'Contacted' | 'Qualified' | 'Proposal' | 'Won' | 'Lost'

export type LeadStageKey = DbLeadStage
