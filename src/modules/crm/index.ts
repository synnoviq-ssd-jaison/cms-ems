export { ClientsPage } from '@/modules/crm/pages/ClientsPage'
export { LeadsPage } from '@/modules/crm/pages/LeadsPage'
export { CrmProvider } from '@/modules/crm/hooks/CrmProvider'
export { useCrmStore } from '@/modules/crm/hooks/crm-context'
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
  AddCommunicationInput,
  Client,
  ClientFormInput,
  ClientStatus,
  CommunicationChannel,
  CommunicationEntityType,
  CrmCommunication,
  CrmDashboardStats,
  Lead,
  LeadConversionInput,
  LeadFormInput,
  LeadProposal,
  LeadProposalInput,
  LeadStage,
  LeadStatus,
} from '@/modules/crm/types/crm.types'
