import { useMutation, useQueryClient } from '@tanstack/react-query'
import { emitAuditEvent } from '@/lib/audit-email'
import type { ConvertLeadPayload } from '@/modules/crm/schemas/lead-conversion.schemas'
import { convertLead } from '@/modules/crm/services/lead-conversion.service'

export function useConvertLeadMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: ConvertLeadPayload) => convertLead(input),
    retry: false,
    onSuccess: (result, variables) => {
      void emitAuditEvent({
        module: 'PROJECTS',
        eventType: 'LEAD_CONVERTED_TO_PROJECT',
        subjectContext: variables.project_name,
        payload: {
          lead_id: variables.lead,
          project_id: result.projectId,
          target_date: variables.target_date,
        },
      })
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['leads'] }),
        queryClient.invalidateQueries({ queryKey: ['leads', 'detail', variables.lead] }),
        queryClient.invalidateQueries({ queryKey: ['clients'] }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
      ])
    },
  })
}
