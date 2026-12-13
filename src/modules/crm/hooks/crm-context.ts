import { createContext, useContext } from 'react'
import type {
  AddCommunicationInput,
  Client,
  ClientFormInput,
  CommunicationEntityType,
  Lead,
  LeadFormInput,
  LeadProposalInput,
} from '@/modules/crm/types/crm.types'

export interface CrmContextValue {
  clients: readonly Client[]
  leads: readonly Lead[]
  addClient: (input: ClientFormInput) => Client
  updateClient: (clientId: string, input: ClientFormInput) => Client | null
  archiveClient: (clientId: string) => Client | null
  restoreClient: (clientId: string) => Client | null
  addLead: (input: LeadFormInput) => Lead
  updateLead: (leadId: string, input: LeadFormInput) => Lead | null
  updateLeadFollowUpDate: (leadId: string, followUpDate: string) => Lead | null
  addCommunication: (
    entityType: CommunicationEntityType,
    entityId: string,
    input: AddCommunicationInput,
  ) => void
  updateLeadProposal: (leadId: string, input: LeadProposalInput) => Lead | null
}

export const CrmContext = createContext<CrmContextValue | null>(null)

export function useCrmStore(): CrmContextValue {
  const context = useContext(CrmContext)
  if (!context) {
    throw new Error('useCrmStore must be used within CrmProvider.')
  }
  return context
}
