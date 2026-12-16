import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ConvertLeadPayload } from '@/modules/crm/schemas/lead-conversion.schemas'
import { convertLead } from '@/modules/crm/services/lead-conversion.service'

export function useConvertLeadMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: ConvertLeadPayload) => convertLead(input),
    retry: false,
    onSuccess: (_data, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['leads'] }),
        queryClient.invalidateQueries({ queryKey: ['leads', 'detail', variables.lead] }),
        queryClient.invalidateQueries({ queryKey: ['clients'] }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
      ]),
  })
}
