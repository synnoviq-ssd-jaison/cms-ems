export { EmailAuditLogsPage } from '@/modules/email-audit/pages/EmailAuditLogsPage'
export { EmailPayloadDrawerContent } from '@/modules/email-audit/components/EmailPayloadDrawerContent'
export type { EmailPayloadDrawerContentProps } from '@/modules/email-audit/components/EmailPayloadDrawerContent'
export { EmailFailureBanner } from '@/modules/email-audit/components/EmailFailureBanner'
export {
  emailAuditKeys,
  useEmailAuditLog,
  useEmailAuditLogs,
  useFailedAuditEmailCount,
} from '@/modules/email-audit/hooks/useEmailAudit'
export type { EmailAuditQueryOptions } from '@/modules/email-audit/hooks/useEmailAudit'
export {
  assertDirectorEmailAuditAccess,
  canAccessEmailAuditLogs,
  getEmailAuditLogById,
  getFailedAuditEmailCount,
  listEmailAuditLogs,
} from '@/modules/email-audit/services/email-audit.service'
export type { EmailAuditViewer } from '@/modules/email-audit/services/email-audit.service'
export {
  EMAIL_AUDIT_DATE_PRESET_OPTIONS,
  EMAIL_AUDIT_DIRECTION_FILTER_OPTIONS,
  EMAIL_AUDIT_DIRECTION_LABELS,
  EMAIL_AUDIT_MODULE_FILTER_OPTIONS,
  EMAIL_AUDIT_MODULE_LABELS,
  EMAIL_AUDIT_STATUS_FILTER_OPTIONS,
  EMAIL_DELIVERY_STATUS_META,
  FAILED_AUDIT_EMAILS_ROUTE,
  countFailedAuditEmails,
  filterEmailAuditRecords,
  formatEmailAuditTimestampIst,
  formatPayloadJson,
  getEmailAuditDirectionLabel,
  getEmailAuditModuleLabel,
  getEmailDeliveryStatusMeta,
  getEmailFailureDismissKey,
  isValidIstCalendarDate,
  matchesEmailAuditSearch,
  resolveEmailAuditDateBounds,
  sortEmailAuditRecordsNewestFirst,
} from '@/modules/email-audit/utils/email-audit.utils'
export {
  DEFAULT_EMAIL_AUDIT_FILTERS,
  EMAIL_AUDIT_MODULES,
  EmailAuditModuleError,
} from '@/modules/email-audit/types/email-audit.types'
export type {
  BackendEmailDeliveryStatus,
  EmailAuditDataSource,
  EmailAuditDatePreset,
  EmailAuditDetailResponse,
  EmailAuditDirection,
  EmailAuditDirectionFilter,
  EmailAuditErrorCode,
  EmailAuditFilters,
  EmailAuditJsonPrimitive,
  EmailAuditJsonValue,
  EmailAuditListResponse,
  EmailAuditModule,
  EmailAuditModuleFilter,
  EmailAuditRecord,
  EmailAuditStatusFilter,
  EmailDeliveryStatus,
  FailedAuditEmailCountResponse,
} from '@/modules/email-audit/types/email-audit.types'
