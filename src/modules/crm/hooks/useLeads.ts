import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY }),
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
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY }),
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
