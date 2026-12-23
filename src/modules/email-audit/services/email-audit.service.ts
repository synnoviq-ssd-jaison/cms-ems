import { supabase } from '@/lib/supabase'
import type { UserProfile } from '@/modules/auth'
import {
  DEFAULT_EMAIL_AUDIT_FILTERS,
  EmailAuditModuleError,
  type EmailAuditDetailResponse,
  type EmailAuditDirection,
  type EmailAuditFilters,
  type EmailAuditListResponse,
  type EmailAuditModule,
  type EmailAuditRecord,
  type EmailDeliveryStatus,
  type FailedAuditEmailCountResponse,
} from '@/modules/email-audit/types/email-audit.types'
import {
  MOCK_EMAIL_AUDIT_DATA_SOURCE,
  getMockEmailAuditRecordById,
  getMockEmailAuditRecords,
  isMockEmailAuditEnabled,
} from '@/modules/email-audit/services/email-audit.mock'
import {
  countFailedAuditEmails,
  filterEmailAuditRecords,
  isEmailDispatchRecord,
  resolveEmailAuditDateBounds,
} from '@/modules/email-audit/utils/email-audit.utils'

export type EmailAuditViewer =
  | Pick<UserProfile, 'id' | 'role' | 'is_active'>
  | null
  | undefined

export function canAccessEmailAuditLogs(viewer: EmailAuditViewer): boolean {
  return Boolean(viewer && viewer.is_active && viewer.role === 'director')
}

export function assertDirectorEmailAuditAccess(viewer: EmailAuditViewer): void {
  if (!canAccessEmailAuditLogs(viewer)) {
    throw new EmailAuditModuleError(
      'FORBIDDEN',
      'Email Audit Logs are restricted to active Directors.',
    )
  }
}

function shouldUseMockMode(): boolean {
  return import.meta.env.VITE_USE_MOCK_EMAIL_AUDIT === 'true' && isMockEmailAuditEnabled()
}

interface DbEmailAuditRow {
  id: string
  direction: string
  module: string
  event_type: string
  actor_email: string | null
  recipients: string[]
  subject: string
  payload_json: EmailAuditRecord['payload_json']
  provider_msg_id: string | null
  delivery_status: string
  retry_count: number
  last_error: string | null
  created_at_ist: string
}

function mapDbRowToEmailAuditRecord(row: DbEmailAuditRow): EmailAuditRecord {
  const direction: EmailAuditDirection =
    row.direction === 'inbound' || row.direction === 'incoming' ? 'incoming' : 'outgoing'
  const deliveryStatus: EmailDeliveryStatus =
    row.delivery_status === 'sent' ||
    row.delivery_status === 'failed' ||
    row.delivery_status === 'skipped' ||
    row.delivery_status === 'retrying'
      ? row.delivery_status
      : 'skipped'

  return {
    id: row.id,
    direction,
    module: (row.module as EmailAuditModule) || 'SYSTEM_AUDIT',
    event_type: row.event_type,
    actor_email: row.actor_email ?? '',
    recipients: Array.isArray(row.recipients) ? row.recipients : [],
    subject: row.subject,
    payload_json: row.payload_json ?? {},
    provider_msg_id: row.provider_msg_id,
    delivery_status: deliveryStatus,
    retry_count: row.retry_count ?? 0,
    last_error: row.last_error,
    created_at_ist: row.created_at_ist,
  }
}

export async function listEmailAuditLogs(
  viewer: EmailAuditViewer,
  filters: Partial<EmailAuditFilters> = {},
): Promise<EmailAuditListResponse> {
  assertDirectorEmailAuditAccess(viewer)

  const mergedFilters: EmailAuditFilters = {
    ...DEFAULT_EMAIL_AUDIT_FILTERS,
    ...filters,
  }

  const dateValidation = resolveEmailAuditDateBounds(
    mergedFilters.datePreset,
    mergedFilters.startDate,
    mergedFilters.endDate,
  )
  if (dateValidation.error) {
    throw new EmailAuditModuleError('INVALID_DATE_RANGE', dateValidation.error)
  }

  if (shouldUseMockMode()) {
    const records = filterEmailAuditRecords(
      getMockEmailAuditRecords().filter(isEmailDispatchRecord),
      mergedFilters,
    )
    return {
      records,
      total_count: records.length,
      data_source: MOCK_EMAIL_AUDIT_DATA_SOURCE,
      is_demo_data: true,
    }
  }

  const { data, error } = await supabase
    .from('email_audit_logs')
    .select(
      'id, direction, module, event_type, actor_email, recipients, subject, payload_json, provider_msg_id, delivery_status, retry_count, last_error, created_at_ist',
    )
    .neq('delivery_status', 'skipped')
    .order('created_at_ist', { ascending: false })
    .limit(500)

  if (error) {
    throw new EmailAuditModuleError('BACKEND_UNAVAILABLE', error.message)
  }

  const mapped = ((data ?? []) as DbEmailAuditRow[])
    .map(mapDbRowToEmailAuditRecord)
    .filter(isEmailDispatchRecord)
  const records = filterEmailAuditRecords(mapped, mergedFilters)

  return {
    records,
    total_count: records.length,
    data_source: 'supabase_live',
    is_demo_data: false,
  }
}

export async function getEmailAuditLogById(
  viewer: EmailAuditViewer,
  id: string,
): Promise<EmailAuditDetailResponse> {
  assertDirectorEmailAuditAccess(viewer)

  if (shouldUseMockMode()) {
    return {
      record: getMockEmailAuditRecordById(id),
      data_source: MOCK_EMAIL_AUDIT_DATA_SOURCE,
      is_demo_data: true,
    }
  }

  const { data, error } = await supabase
    .from('email_audit_logs')
    .select(
      'id, direction, module, event_type, actor_email, recipients, subject, payload_json, provider_msg_id, delivery_status, retry_count, last_error, created_at_ist',
    )
    .eq('id', id)
    .single()

  if (error || !data) {
    throw new EmailAuditModuleError(
      'FETCH_FAILED',
      error?.message ?? 'Email audit log record not found.',
    )
  }

  return {
    record: mapDbRowToEmailAuditRecord(data as DbEmailAuditRow),
    data_source: 'supabase_live',
    is_demo_data: false,
  }
}

/**
 * Returns the global count of failed audit emails (`delivery_status === 'failed'`).
 * Never computed from filtered or paginated list subsets.
 */
export async function getFailedAuditEmailCount(
  viewer: EmailAuditViewer,
): Promise<FailedAuditEmailCountResponse> {
  assertDirectorEmailAuditAccess(viewer)

  if (shouldUseMockMode()) {
    const count = countFailedAuditEmails(getMockEmailAuditRecords())
    return {
      count,
      data_source: MOCK_EMAIL_AUDIT_DATA_SOURCE,
      is_demo_data: true,
    }
  }

  const { count, error } = await supabase
    .from('email_audit_logs')
    .select('id', { count: 'exact', head: true })
    .eq('delivery_status', 'failed')
    .neq('delivery_status', 'skipped')
    .not('recipients', 'is', null)
    .not('recipients', 'eq', '{}')
    .or('payload_json->>free_tier_policy.is.null,payload_json->>free_tier_policy.neq.in_app_only')

  if (error) {
    throw new EmailAuditModuleError('BACKEND_UNAVAILABLE', error.message)
  }

  return {
    count: count ?? 0,
    data_source: 'supabase_live',
    is_demo_data: false,
  }
}
