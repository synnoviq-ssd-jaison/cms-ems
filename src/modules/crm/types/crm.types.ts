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

export type CommunicationChannel = 'Call' | 'Email' | 'Meeting' | 'Internal Note'

export interface LeadCommunication {
  id: string
  leadId: string
  timestamp: string
  channel: CommunicationChannel
  author: string
  summary: string
  /** Indicates this entry is local synthetic UI history, not a dispatched external message. */
  isLocalRecord: true
}

export interface Lead {
  id: string
  leadName: string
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
  communications: LeadCommunication[]
}

export interface LeadFormInput {
  leadName: string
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
