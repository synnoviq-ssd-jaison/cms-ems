export type ClientStatus = 'Active' | 'Onboarding' | 'At Risk' | 'Inactive'

export type CommunicationChannel = 'Call' | 'Email' | 'Meeting' | 'Note'

export type CommunicationEntityType = 'client' | 'lead'

export interface CrmCommunication {
  id: string
  entityType: CommunicationEntityType
  entityId: string
  occurredAt: string
  channel: CommunicationChannel
  author: string
  summary: string
  /** Indicates this entry is local synthetic UI history, not persisted in a backend database. */
  isLocalRecord: true
}

export interface AddCommunicationInput {
  channel: CommunicationChannel
  occurredAt: string
  summary: string
  author?: string
}

export interface Client {
  id: string
  companyName: string
  contactName: string
  contactEmail: string
  contactPhone: string
  industry: string
  accountOwner: string
  status: ClientStatus
  isArchived: boolean
  archivedAt?: string
  activeProjectsCount: number
  city: string
  notes: string
  createdAt: string
  communications: CrmCommunication[]
}

export interface ClientFormInput {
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

export type CreateClientInput = ClientFormInput

/**
 * Pipeline progression stage, kept intentionally distinct from operational LeadStatus.
 */
export type LeadStage =
  | 'New'
  | 'Contacted'
  | 'Qualified'
  | 'Proposal'
  | 'Won'
  | 'Lost'

/**
 * Operational handling status of a lead record, independent of pipeline stage.
 */
export type LeadStatus = 'Open' | 'Follow-up Due' | 'On Hold' | 'Closed'

export interface LeadProposal {
  url: string
  version: string
  updatedAt: string
}

export interface LeadProposalInput {
  url: string
  version: string
}

export interface LeadConversionInput {
  leadId: string
  projectName: string
  targetDate: string
}

export interface Lead {
  id: string
  leadName: string
  clientId?: string
  companyName: string
  email: string
  phone: string
  source: string
  owner: string
  stage: LeadStage
  status: LeadStatus
  followUpDate: string
  summary: string
  updatedAt: string
  communications: CrmCommunication[]
  proposal?: LeadProposal
}

export interface LeadFormInput {
  leadName: string
  clientId?: string
  companyName: string
  email: string
  phone: string
  source: string
  owner: string
  stage: LeadStage
  status: LeadStatus
  followUpDate: string
  summary: string
}

export interface CrmDashboardStats {
  totalLeads: number
  activeLeads: number
  wonLeads: number
  lostLeads: number
  pendingFollowUps: number
  overdueFollowUps: number
  pipelineByStage: ReadonlyArray<{
    stage: LeadStage
    count: number
  }>
}
