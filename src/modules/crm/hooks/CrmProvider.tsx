import { useCallback, useMemo, useState } from 'react'
import type * as React from 'react'
import { CrmContext } from '@/modules/crm/hooks/crm-context'
import {
  INITIAL_MOCK_CLIENTS,
  INITIAL_MOCK_LEADS,
} from '@/modules/crm/services/crm.mock'
import type {
  Client,
  CommunicationChannel,
  CreateClientInput,
  Lead,
  LeadCommunication,
  LeadFormInput,
} from '@/modules/crm/types/crm.types'

function formatTodayDate(): string {
  return new Date().toISOString().slice(0, 10)
}

function formatCurrentTimestamp(): string {
  const now = new Date()
  const date = now.toISOString().slice(0, 10)
  const time = now.toTimeString().slice(0, 5)
  return `${date} ${time}`
}

export function CrmProvider({ children }: { children: React.ReactNode }) {
  const [clients, setClients] = useState<Client[]>(() => [
    ...INITIAL_MOCK_CLIENTS,
  ])
  const [leads, setLeads] = useState<Lead[]>(() => [...INITIAL_MOCK_LEADS])

  const addClient = useCallback((input: CreateClientInput): Client => {
    const newClient: Client = {
      id: `CL-${1001 + Math.floor(Math.random() * 8999)}`,
      companyName: input.companyName.trim(),
      contactName: input.contactName.trim(),
      contactEmail: input.contactEmail.trim(),
      contactPhone: input.contactPhone.trim(),
      industry: input.industry.trim(),
      accountOwner: input.accountOwner.trim(),
      status: input.status,
      activeProjectsCount: 0,
      city: input.city.trim() || 'Remote',
      notes: input.notes.trim(),
      createdAt: formatTodayDate(),
    }
    setClients((prev) => [newClient, ...prev])
    return newClient
  }, [])

  const addLead = useCallback((input: LeadFormInput): Lead => {
    const leadId = `LD-${2001 + Math.floor(Math.random() * 7999)}`
    const initialNote: LeadCommunication = {
      id: `CM-${Date.now()}`,
      leadId,
      timestamp: formatCurrentTimestamp(),
      channel: 'Internal Note',
      author: input.owner.trim() || 'Workspace User',
      summary: 'Created local lead record in CRM UI.',
      isLocalRecord: true,
    }
    const newLead: Lead = {
      id: leadId,
      leadName: input.leadName.trim(),
      companyName: input.companyName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      source: input.source.trim(),
      owner: input.owner.trim(),
      stage: input.stage,
      status: input.status,
      followUpDate: input.followUpDate,
      summary: input.summary.trim(),
      updatedAt: formatTodayDate(),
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
            companyName: input.companyName.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            source: input.source.trim(),
            owner: input.owner.trim(),
            stage: input.stage,
            status: input.status,
            followUpDate: input.followUpDate,
            summary: input.summary.trim(),
            updatedAt: formatTodayDate(),
          }
          return updatedLead
        }),
      )
      return updatedLead
    },
    [],
  )

  const addLeadCommunication = useCallback(
    (
      leadId: string,
      channel: CommunicationChannel,
      summary: string,
      author = 'Preview User',
    ): Lead | null => {
      const trimmedSummary = summary.trim()
      if (!trimmedSummary) return null

      let updatedLead: Lead | null = null
      const entry: LeadCommunication = {
        id: `CM-${Date.now()}`,
        leadId,
        timestamp: formatCurrentTimestamp(),
        channel,
        author,
        summary: trimmedSummary,
        isLocalRecord: true,
      }

      setLeads((prev) =>
        prev.map((lead) => {
          if (lead.id !== leadId) return lead
          updatedLead = {
            ...lead,
            updatedAt: formatTodayDate(),
            communications: [entry, ...lead.communications],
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
      addLead,
      updateLead,
      addLeadCommunication,
    }),
    [clients, leads, addClient, addLead, updateLead, addLeadCommunication],
  )

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>
}
