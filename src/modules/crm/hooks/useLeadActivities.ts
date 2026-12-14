import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CreateLeadActivityPayload } from '@/modules/crm/schemas/lead-activities.schemas'
import {
  createLeadActivity,
  getLeadActivityById,
  listLeadActivities,
} from '@/modules/crm/services/lead-activities.service'

const LEAD_ACTIVITIES_QUERY_KEY = ['lead-activities'] as const
const LEADS_QUERY_KEY = ['leads'] as const

export function useLeadActivities(leadId: string | null | undefined) {
  return useQuery({
    queryKey: [...LEAD_ACTIVITIES_QUERY_KEY, leadId],
    queryFn: () => listLeadActivities(leadId as string),
    enabled: Boolean(leadId),
    refetchInterval: 30_000,
  })
}

export function useLeadActivity(activityId: string | null | undefined) {
  return useQuery({
    queryKey: [...LEAD_ACTIVITIES_QUERY_KEY, 'detail', activityId],
    queryFn: () => getLeadActivityById(activityId as string),
    enabled: Boolean(activityId),
  })
}

export function useCreateLeadActivityMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateLeadActivityPayload) => createLeadActivity(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...LEAD_ACTIVITIES_QUERY_KEY, variables.lead_id],
      })
      void queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY })
    },
  })
}
