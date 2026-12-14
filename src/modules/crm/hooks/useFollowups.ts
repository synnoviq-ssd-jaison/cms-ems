import { useMemo } from 'react'
import { useLeads, useUpdateLeadFollowUpMutation } from '@/modules/crm/hooks/useLeads'
import { getFollowUpBuckets } from '@/modules/crm/services/followups.service'

export function useFollowUpSummary(ownerId?: string) {
  const leadsQuery = useLeads(ownerId ? { ownerId } : {})

  const summary = useMemo(
    () => getFollowUpBuckets(leadsQuery.data ?? []),
    [leadsQuery.data],
  )

  return {
    ...leadsQuery,
    summary,
  }
}

export { useUpdateLeadFollowUpMutation }
