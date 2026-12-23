import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { emitAuditEvent } from '@/lib/audit-email'
import type {
  CreateLeadPayload,
  DbLeadStage,
  UpdateLeadPayload,
} from '@/modules/crm/schemas/leads.schemas'
import {
  archiveLead,
  createLead,
  getLeadById,
  listArchivedLeads,
  listLeads,
  restoreLead,
  updateLead,
  updateLeadFollowUp,
  updateLeadStage,
  type LeadFilters,
} from '@/modules/crm/services/leads.service'

const LEADS_QUERY_KEY = ['leads'] as const

export function useLeads(filters: LeadFilters = {}) {
  return useQuery({
    queryKey: [...LEADS_QUERY_KEY, filters],
    queryFn: () => listLeads(filters),
    refetchInterval: 30_000,
  })
}

export function useArchivedLeads(enabled = true) {
  return useQuery({
    queryKey: [...LEADS_QUERY_KEY, 'archived'],
    queryFn: () => listArchivedLeads(),
    enabled,
  })
}

export function useLead(id: string | null | undefined) {
  return useQuery({
    queryKey: [...LEADS_QUERY_KEY, 'detail', id],
    queryFn: () => getLeadById(id as string),
    enabled: Boolean(id),
    refetchInterval: 30_000,
  })
}

export function useCreateLeadMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateLeadPayload) => createLead(input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY }),
  })
}

export function useUpdateLeadMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateLeadPayload }) =>
      updateLead(id, input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY }),
  })
}

export function useUpdateLeadStageMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: DbLeadStage }) =>
      updateLeadStage(id, stage),
    onSuccess: (updated, variables) => {
      if (variables.stage === 'won' || variables.stage === 'lost') {
        void emitAuditEvent({
          module: 'CRM',
          eventType: `LEAD_${variables.stage.toUpperCase()}`,
          subjectContext: updated.title,
          payload: { lead_id: updated.id, stage: variables.stage },
        })
      }
      return queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY })
    },
  })
}

export function useUpdateLeadFollowUpMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      nextFollowupAt,
      nextAction,
    }: {
      id: string
      nextFollowupAt: string | null
      nextAction?: string | null
    }) => updateLeadFollowUp(id, nextFollowupAt, nextAction),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY }),
  })
}

export function useArchiveLeadMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => archiveLead(id),
    onSuccess: (_data, id) => {
      void emitAuditEvent({
        module: 'SYSTEM_AUDIT',
        eventType: 'LEAD_ARCHIVED',
        subjectContext: id,
        payload: { lead_id: id },
      })
      return queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY })
    },
  })
}

export function useRestoreLeadMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => restoreLead(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY }),
  })
}
