import type { UserProfile } from '@/modules/auth'
import {
  DEFAULT_EMAIL_AUDIT_FILTERS,
  EmailAuditModuleError,
  type EmailAuditDetailResponse,
  type EmailAuditFilters,
  type EmailAuditListResponse,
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
  resolveEmailAuditDateBounds,
} from '@/modules/email-audit/utils/email-audit.utils'

/**
 * Temporary read-only Email Audit Logs service layer.
 *
 * Confirmed future live-query contract (integration seam):
 * - Table: `public.email_audit_logs` (immutable, Director SELECT-only via RLS).
 * - `listEmailAuditLogs(filters)`: read with server-side filters & pagination
 *   ordered by `created_at_ist DESC`.
 * - `getFailedAuditEmailCount()`: global count of rows from
 *   `public.email_audit_logs` where `delivery_status = 'failed'` (not restricted
 *   to today or last 7 days; excludes `sent`, `skipped`, and `retrying`).
 *
 * Strictly read-only: NO insert, update, delete, resend, or retry functions.
 * Never enables mock data automatically in production and never falls back
 * silently to mock data after an error.
 */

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

function assertMockSourceAvailable(): void {
  if (!isMockEmailAuditEnabled()) {
    throw new EmailAuditModuleError(
      'BACKEND_UNAVAILABLE',
      'Live email audit logs backend is not yet connected. Demo data is disabled outside development.',
    )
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

  assertMockSourceAvailable()

  const records = filterEmailAuditRecords(
    getMockEmailAuditRecords(),
    mergedFilters,
  )

  return {
    records,
    total_count: records.length,
    data_source: MOCK_EMAIL_AUDIT_DATA_SOURCE,
    is_demo_data: true,
  }
}

export async function getEmailAuditLogById(
  viewer: EmailAuditViewer,
  id: string,
): Promise<EmailAuditDetailResponse> {
  assertDirectorEmailAuditAccess(viewer)
  assertMockSourceAvailable()

  return {
    record: getMockEmailAuditRecordById(id),
    data_source: MOCK_EMAIL_AUDIT_DATA_SOURCE,
    is_demo_data: true,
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
  assertMockSourceAvailable()

  const count = countFailedAuditEmails(getMockEmailAuditRecords())

  return {
    count,
    data_source: MOCK_EMAIL_AUDIT_DATA_SOURCE,
    is_demo_data: true,
  }
}
