import { useCallback, useMemo, useState } from 'react'
import type * as React from 'react'
import { CrmContext } from '@/modules/crm/hooks/crm-context'
import {
  INITIAL_MOCK_CLIENTS,
  INITIAL_MOCK_LEADS,
} from '@/modules/crm/services/crm.mock'
import type {
  AddCommunicationInput,
  Client,
  ClientFormInput,
  CommunicationEntityType,
  CrmCommunication,
  Lead,
  LeadFormInput,
  LeadProposalInput,
} from '@/modules/crm/types/crm.types'
import {
  getLocalCurrentDateTimeInput,
  getLocalTodayIsoDate,
  isValidIsoDate,
} from '@/modules/crm/utils/date.utils'

export function CrmProvider({ children }: { children: React.ReactNode }) {
  const [clients, setClients] = useState<Client[]>(() => [
    ...INITIAL_MOCK_CLIENTS,
  ])
  const [leads, setLeads] = useState<Lead[]>(() => [...INITIAL_MOCK_LEADS])

  const addClient = useCallback((input: ClientFormInput): Client => {
    const newClient: Client = {
      id: `CL-${1001 + Math.floor(Math.random() * 8999)}`,
      companyName: input.companyName.trim(),
      contactName: input.contactName.trim(),
      contactEmail: input.contactEmail.trim(),
      contactPhone: input.contactPhone.trim(),
      industry: input.industry.trim(),
      accountOwner: input.accountOwner.trim(),
      status: input.status,
      isArchived: false,
      activeProjectsCount: 0,
      city: input.city.trim() || 'Remote',
      notes: input.notes.trim(),
      createdAt: getLocalTodayIsoDate(),
      communications: [],
    }
    setClients((prev) => [newClient, ...prev])
    return newClient
  }, [])

  const updateClient = useCallback(
    (clientId: string, input: ClientFormInput): Client | null => {
      let updated: Client | null = null
      setClients((prev) =>
        prev.map((client) => {
          if (client.id !== clientId) return client
          updated = {
            ...client,
            companyName: input.companyName.trim(),
            contactName: input.contactName.trim(),
            contactEmail: input.contactEmail.trim(),
            contactPhone: input.contactPhone.trim(),
            industry: input.industry.trim(),
            accountOwner: input.accountOwner.trim(),
            status: input.status,
            city: input.city.trim() || 'Remote',
            notes: input.notes.trim(),
          }
          return updated
        }),
      )
      return updated
    },
    [],
  )

  const archiveClient = useCallback((clientId: string): Client | null => {
    let archived: Client | null = null
    setClients((prev) =>
      prev.map((client) => {
        if (client.id !== clientId) return client
        archived = {
          ...client,
          isArchived: true,
          archivedAt: getLocalTodayIsoDate(),
        }
        return archived
      }),
    )
    return archived
  }, [])

  const restoreClient = useCallback((clientId: string): Client | null => {
    let restored: Client | null = null
    setClients((prev) =>
      prev.map((client) => {
        if (client.id !== clientId) return client
        restored = {
          ...client,
          isArchived: false,
          archivedAt: undefined,
        }
        return restored
      }),
    )
    return restored
  }, [])

  const addLead = useCallback((input: LeadFormInput): Lead => {
    const leadId = `LD-${2001 + Math.floor(Math.random() * 7999)}`
    const initialNote: CrmCommunication = {
      id: `CM-${Date.now()}`,
      entityType: 'lead',
      entityId: leadId,
      occurredAt: getLocalCurrentDateTimeInput(),
      channel: 'Note',
      author: input.owner.trim() || 'Workspace User',
      summary: 'Created local lead record in CRM UI.',
      isLocalRecord: true,
    }
    const newLead: Lead = {
      id: leadId,
      leadName: input.leadName.trim(),
      clientId: input.clientId || undefined,
      companyName: input.companyName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      source: input.source.trim(),
      owner: input.owner.trim(),
      stage: input.stage,
      status: input.status,
      followUpDate: input.followUpDate,
      summary: input.summary.trim(),
      updatedAt: getLocalTodayIsoDate(),
      communications: [initialNote],
    }
    setLeads((prev) => [newLead, ...prev])
    return newLead
  }, [])

  const updateLead = useCallback(
    (leadId: string, input: LeadFormInput): Lead | null => {
      let updatedLead: Lead | null = null
      setLeads((prev) =>
        prev.map((lead) => {
          if (lead.id !== leadId) return lead
          updatedLead = {
            ...lead,
            leadName: input.leadName.trim(),
            clientId: input.clientId || undefined,
            companyName: input.companyName.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            source: input.source.trim(),
            owner: input.owner.trim(),
            stage: input.stage,
            status: input.status,
            followUpDate: input.followUpDate,
            summary: input.summary.trim(),
            updatedAt: getLocalTodayIsoDate(),
          }
          return updatedLead
        }),
      )
      return updatedLead
    },
    [],
  )

  const updateLeadFollowUpDate = useCallback(
    (leadId: string, followUpDate: string): Lead | null => {
      if (!isValidIsoDate(followUpDate)) return null
      let updatedLead: Lead | null = null
      setLeads((prev) =>
        prev.map((lead) => {
          if (lead.id !== leadId) return lead
          updatedLead = {
            ...lead,
            followUpDate,
            updatedAt: getLocalTodayIsoDate(),
          }
          return updatedLead
        }),
      )
      return updatedLead
    },
    [],
  )

  const addCommunication = useCallback(
    (
      entityType: CommunicationEntityType,
      entityId: string,
      input: AddCommunicationInput,
    ): void => {
      const trimmedSummary = input.summary.trim()
      if (!trimmedSummary) return

      const entry: CrmCommunication = {
        id: `CM-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        entityType,
        entityId,
        occurredAt: input.occurredAt || getLocalCurrentDateTimeInput(),
        channel: input.channel,
        author: input.author?.trim() || 'Workspace User',
        summary: trimmedSummary,
        isLocalRecord: true,
      }

      if (entityType === 'lead') {
        setLeads((prev) =>
          prev.map((lead) =>
            lead.id === entityId
              ? {
                  ...lead,
                  updatedAt: getLocalTodayIsoDate(),
                  communications: [entry, ...lead.communications],
                }
              : lead,
          ),
        )
        return
      }

      setClients((prev) =>
        prev.map((client) =>
          client.id === entityId
            ? {
                ...client,
                communications: [entry, ...client.communications],
              }
            : client,
        ),
      )
    },
    [],
  )

  const updateLeadProposal = useCallback(
    (leadId: string, input: LeadProposalInput): Lead | null => {
      let updatedLead: Lead | null = null
      const today = getLocalTodayIsoDate()
      setLeads((prev) =>
        prev.map((lead) => {
          if (lead.id !== leadId) return lead
          updatedLead = {
            ...lead,
            updatedAt: today,
            proposal: {
              url: input.url.trim(),
              version: input.version.trim(),
              updatedAt: today,
            },
          }
          return updatedLead
        }),
      )
      return updatedLead
    },
    [],
  )

  const value = useMemo(
    () => ({
      clients,
      leads,
      addClient,
      updateClient,
      archiveClient,
      restoreClient,
      addLead,
      updateLead,
      updateLeadFollowUpDate,
      addCommunication,
      updateLeadProposal,
    }),
    [
      clients,
      leads,
      addClient,
      updateClient,
      archiveClient,
      restoreClient,
      addLead,
      updateLead,
      updateLeadFollowUpDate,
      addCommunication,
      updateLeadProposal,
    ],
  )

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>
}
