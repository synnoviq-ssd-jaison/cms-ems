import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/modules/auth'
import {
  canAccessEmailAuditLogs,
  getEmailAuditLogById,
  getFailedAuditEmailCount,
  listEmailAuditLogs,
} from '@/modules/email-audit/services/email-audit.service'
import {
  DEFAULT_EMAIL_AUDIT_FILTERS,
  type EmailAuditFilters,
} from '@/modules/email-audit/types/email-audit.types'

function normalizeFilters(
  filters?: Partial<EmailAuditFilters>,
): EmailAuditFilters {
  return {
    ...DEFAULT_EMAIL_AUDIT_FILTERS,
    ...filters,
    search: (filters?.search ?? '').trim(),
    startDate: filters?.startDate?.trim() || undefined,
    endDate: filters?.endDate?.trim() || undefined,
  }
}

export const emailAuditKeys = {
  all: ['email-audit'] as const,
  list: (viewerId: string, role: string, filters: EmailAuditFilters) =>
    [...emailAuditKeys.all, 'list', viewerId, role, filters] as const,
  detail: (viewerId: string, role: string, recordId: string | null) =>
    [...emailAuditKeys.all, 'detail', viewerId, role, recordId] as const,
  failedCount: (viewerId: string, role: string) =>
    [...emailAuditKeys.all, 'failed-count', viewerId, role] as const,
}

export interface EmailAuditQueryOptions {
  enabled?: boolean
}

export function useEmailAuditLogs(
  filters?: Partial<EmailAuditFilters>,
  options?: EmailAuditQueryOptions,
) {
  const { user, isAuthenticated } = useAuth()
  const viewerId = user?.id ?? 'anonymous'
  const role = user?.role ?? 'anonymous'
  const authorized = isAuthenticated && canAccessEmailAuditLogs(user)
  const normalized = normalizeFilters(filters)

  return useQuery({
    queryKey: emailAuditKeys.list(viewerId, role, normalized),
    queryFn: () => listEmailAuditLogs(user, normalized),
    enabled: authorized && (options?.enabled ?? true),
    // Automatic polling intentionally omitted until explicitly required.
  })
}

export function useEmailAuditLog(
  id: string | null | undefined,
  options?: EmailAuditQueryOptions,
) {
  const { user, isAuthenticated } = useAuth()
  const viewerId = user?.id ?? 'anonymous'
  const role = user?.role ?? 'anonymous'
  const normalizedId = id?.trim() || null
  const authorized = isAuthenticated && canAccessEmailAuditLogs(user)

  return useQuery({
    queryKey: emailAuditKeys.detail(viewerId, role, normalizedId),
    queryFn: () => getEmailAuditLogById(user, normalizedId as string),
    enabled: Boolean(normalizedId) && authorized && (options?.enabled ?? true),
  })
}

export function useFailedAuditEmailCount(options?: EmailAuditQueryOptions) {
  const { user, isAuthenticated } = useAuth()
  const viewerId = user?.id ?? 'anonymous'
  const role = user?.role ?? 'anonymous'
  const authorized = isAuthenticated && canAccessEmailAuditLogs(user)

  return useQuery({
    queryKey: emailAuditKeys.failedCount(viewerId, role),
    queryFn: () => getFailedAuditEmailCount(user),
    enabled: authorized && (options?.enabled ?? true),
    // Automatic polling intentionally omitted until explicitly required.
  })
}
