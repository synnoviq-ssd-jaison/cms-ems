export { ClientsPage } from '@/modules/crm/pages/ClientsPage'
export { LeadsPage } from '@/modules/crm/pages/LeadsPage'
export { CrmProvider } from '@/modules/crm/hooks/CrmProvider'
export {
  useArchiveClientMutation,
  useArchivedClients,
  useClients,
  useCreateClientMutation,
  useRestoreClientMutation,
  useUpdateClientMutation,
} from '@/modules/crm/hooks/useClients'
export {
  useArchiveLeadMutation,
  useArchivedLeads,
  useCreateLeadMutation,
  useLead,
  useLeads,
  useRestoreLeadMutation,
  useUpdateLeadFollowUpMutation,
  useUpdateLeadMutation,
  useUpdateLeadStageMutation,
} from '@/modules/crm/hooks/useLeads'
export {
  useCreateLeadActivityMutation,
  useLeadActivities,
  useLeadActivity,
} from '@/modules/crm/hooks/useLeadActivities'
export { useFollowUpSummary } from '@/modules/crm/hooks/useFollowups'
export { useConvertLeadMutation } from '@/modules/crm/hooks/useConvertLead'
export { ClientFormDialog } from '@/modules/crm/components/ClientFormDialog'
export { AddClientDialog } from '@/modules/crm/components/AddClientDialog'
export { ClientDetailsDrawerContent } from '@/modules/crm/components/ClientDetailsDrawerContent'
export { LeadFormDialog } from '@/modules/crm/components/LeadFormDialog'
export { LeadDetailsDrawerContent } from '@/modules/crm/components/LeadDetailsDrawerContent'
export { CommunicationHistorySection } from '@/modules/crm/components/CommunicationHistorySection'
export { ProposalSection } from '@/modules/crm/components/ProposalSection'
export { ConvertLeadDialog } from '@/modules/crm/components/ConvertLeadDialog'
export { FollowUpManagementSection } from '@/modules/crm/components/FollowUpManagementSection'
export { CrmDashboardSection } from '@/modules/crm/components/CrmDashboardSection'
export type {
  Client,
  ClientFormInput,
  ClientStatus,
  CreateClientInput,
  LeadStage,
  LeadStageKey,
} from '@/modules/crm/types/crm.types'
