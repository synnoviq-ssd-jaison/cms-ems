/**
 * Email Audit Logs backend transport models & frontend display/filter types.
 *
 * IMPORTANT:
 * - Hand-authored from Jaison's confirmed `public.email_audit_logs` contract.
 *   These are NOT generated Supabase database types.
 * - Audit records are strictly immutable and read-only.
 * - Confirmed backend access: active `director` SELECT-only.
 */

export type EmailAuditJsonPrimitive = string | number | boolean | null

export type EmailAuditJsonValue =
  | EmailAuditJsonPrimitive
  | { [key: string]: EmailAuditJsonValue }
  | readonly EmailAuditJsonValue[]

export const EMAIL_AUDIT_MODULES = [
  'AUTH',
  'ATTENDANCE',
  'LEAVE',
  'PROJECTS',
  'TASKS',
  'CRM',
  'TIME_LOGS',
  'FINANCE',
  'SYSTEM_AUDIT',
] as const

export type EmailAuditModule = (typeof EMAIL_AUDIT_MODULES)[number]

export type EmailAuditDirection = 'incoming' | 'outgoing'

/**
 * Confirmed persisted backend delivery statuses on `public.email_audit_logs`.
 */
export type BackendEmailDeliveryStatus = 'sent' | 'failed' | 'skipped'

/**
 * Frontend-supported delivery statuses.
 *
 * NOTE: `'retrying'` is supported strictly as a graceful frontend display state
 * and is NOT currently a confirmed persisted backend enum value.
 */
export type EmailDeliveryStatus = BackendEmailDeliveryStatus | 'retrying'

/**
 * Record structure matching Jaison's confirmed `public.email_audit_logs` row shape.
 *
 * - `provider_msg_id` and `last_error` are confirmed nullable.
 * - `module`, `delivery_status`, and `direction` accept unknown strings only at
 *   transport boundaries via safe display fallbacks in `email-audit.utils.ts`.
 * - Nullability of other fields should be treated as provisional until generated
 *   database types are available.
 */
export interface EmailAuditRecord {
  id: string
  direction: EmailAuditDirection
  module: EmailAuditModule
  event_type: string
  actor_email: string
  recipients: readonly string[]
  subject: string
  payload_json: EmailAuditJsonValue
  provider_msg_id: string | null
  delivery_status: EmailDeliveryStatus
  retry_count: number
  last_error: string | null
  /** ISO-8601 timestamp with explicit timezone offset (IST `+05:30` expected). */
  created_at_ist: string
}

export type EmailAuditModuleFilter = 'all' | EmailAuditModule
export type EmailAuditStatusFilter = 'all' | EmailDeliveryStatus
export type EmailAuditDirectionFilter = 'all' | EmailAuditDirection
export type EmailAuditDatePreset = 'all' | 'today_ist' | 'last_7_days_ist' | 'custom'

export interface EmailAuditFilters {
  module: EmailAuditModuleFilter
  deliveryStatus: EmailAuditStatusFilter
  direction: EmailAuditDirectionFilter
  datePreset: EmailAuditDatePreset
  /** Inclusive custom start date (`YYYY-MM-DD`, IST). Used when `datePreset === 'custom'`. */
  startDate?: string
  /** Inclusive custom end date (`YYYY-MM-DD`, IST). Used when `datePreset === 'custom'`. */
  endDate?: string
  /** Case-insensitive search matched against subject, recipients, and event_type. */
  search: string
}

export const DEFAULT_EMAIL_AUDIT_FILTERS: EmailAuditFilters = {
  module: 'all',
  deliveryStatus: 'all',
  direction: 'all',
  datePreset: 'all',
  startDate: undefined,
  endDate: undefined,
  search: '',
}

export type EmailAuditDataSource = 'supabase_live' | 'mock_demo' | 'unavailable'

export interface EmailAuditListResponse {
  records: EmailAuditRecord[]
  total_count: number
  data_source: EmailAuditDataSource
  is_demo_data: boolean
}

export interface EmailAuditDetailResponse {
  record: EmailAuditRecord | null
  data_source: EmailAuditDataSource
  is_demo_data: boolean
}

export interface FailedAuditEmailCountResponse {
  /** Global count of all records where `delivery_status === 'failed'`. */
  count: number
  data_source: EmailAuditDataSource
  is_demo_data: boolean
}

export type EmailAuditErrorCode =
  | 'FORBIDDEN'
  | 'INVALID_DATE_RANGE'
  | 'BACKEND_UNAVAILABLE'
  | 'FETCH_FAILED'

export class EmailAuditModuleError extends Error {
  readonly code: EmailAuditErrorCode

  constructor(code: EmailAuditErrorCode, message: string) {
    super(message)
    this.name = 'EmailAuditModuleError'
    this.code = code
  }
}
