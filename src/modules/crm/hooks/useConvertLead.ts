import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ConvertLeadPayload } from '@/modules/crm/schemas/lead-conversion.schemas'
import { convertLead } from '@/modules/crm/services/lead-conversion.service'

export function useConvertLeadMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: ConvertLeadPayload) => convertLead(input),
    retry: false,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] })
      void queryClient.invalidateQueries({ queryKey: ['leads', 'detail', variables.lead] })
      void queryClient.invalidateQueries({ queryKey: ['clients'] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}
