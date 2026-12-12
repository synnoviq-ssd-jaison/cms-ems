import { createContext, useContext } from 'react'
import type {
  Client,
  CommunicationChannel,
  CreateClientInput,
  Lead,
  LeadFormInput,
} from '@/modules/crm/types/crm.types'

export interface CrmContextValue {
  clients: readonly Client[]
  leads: readonly Lead[]
  addClient: (input: CreateClientInput) => Client
  addLead: (input: LeadFormInput) => Lead
  updateLead: (leadId: string, input: LeadFormInput) => Lead | null
  addLeadCommunication: (
    leadId: string,
    channel: CommunicationChannel,
    summary: string,
    author?: string,
  ) => Lead | null
}

export const CrmContext = createContext<CrmContextValue | null>(null)

export function useCrmStore(): CrmContextValue {
  const context = useContext(CrmContext)
  if (!context) {
    throw new Error('useCrmStore must be used within CrmProvider.')
  }
  return context
}
